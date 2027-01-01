// What is on record behind a past topic or decision: the exact exchanges in its chat, and the commits, pull requests, decisions and files that came of them.
// A chat's own file can be tens of megabytes, so it is read as a stream, only when a page asks, and what was found is kept until the file changes.
// A link is made only when a command's output, a file the chat wrote, or a commit says so. Never from similar words or dates.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { looksSecret, SECRET } from './inventory.mjs';
import { out } from './sources.mjs';

const LEFT = '[left out: looks like a secret]', NEAR = 120_000, IMAGE = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const GITHUB = /(https:\/\/github\.com\/[\w.-]{1,39}\/[\w.-]{1,100}\/(?:pull|issues)\/\d+\b)/, HOME = /(^|[\s("'`[])(?:~|\/(?:Users|home|private|tmp|var|opt|Volumes))\/[^\s`"'),;:\]|]*/g;
/** Text as written, without what the app's secret checks catch. Full paths become their last name, as everywhere in the app. */
export function hide(text) {
  const mask = s => SECRET.reduce((t, re) => t.replace(new RegExp(re.source, re.flags + 'g'), LEFT), s);
  return text.replace(/[\w+/=-]{2000,}/g, LEFT).replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, LEFT).replace(HOME, (x, a) => a + x.replace(/\/+$/, '').split('/').at(-1))
    .split(GITHUB).map((s, n) => n % 2 ? s : mask(s).split('\n').map(l => looksSecret(l) ? LEFT : l).join('\n')).join('');
}
/** For saved summaries, which are sent as JSON: the same check, and never the words used only to find a message. */
export const safe = (k, v) => k === 'q' ? undefined : typeof v === 'string' && looksSecret(v) ? hide(v) : v;
const flat = s => String(s || '').replace(/\s+/g, ' ').trim(), textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => String(x.text)).join('\n') : '';
const bare = s => s.replace(/<(system-reminder|ide_\w+|user-prompt-submit-hook)>[\s\S]*?(<\/\1>|$)/g, '').trim();
/** What a message in the record is: the owner's words, a message from someone else, or '' for the app's own notes. */
function whose(j, text) {
  const cmd = /^<command-(?:name|message)>/.test(text) && [/<command-name>([^<]*)/, /<command-args>([^<]*)/].map(re => re.exec(text)?.[1].trim()).filter(Boolean).join(' '); if (cmd) return { owner: cmd };
  if (!text || /^(<(task-notification|local-command|bash-)|This session is being continued|\[Request interrupted)/.test(text)) return null;
  const signed = /^(<pasted_content[^>]*>\s*)?<hc /.test(text), kind = (j.origin ?? j.attachment?.origin)?.kind; // agents sign what they write to a chat. The owner can also start with something pasted in
  return signed || (kind ? kind !== 'human' : text[0] === '<' && !/^<pasted_content/.test(text)) || /^(From the ADE:|You are the (strategy )?lead for|Another Claude session sent)/.test(text) ? { other: true } : { owner: text };
}

/** Read a chat's file once: each exchange with its words, and what its commands and edits left behind. */
export async function scan(file) {
  const L = [], waiting = new Map(); let now = null;
  const begin = (j, asked) => L.push(now = { id: String(j.uuid || ''), at: Date.parse(j.timestamp) || 0, asked: hide(asked), key: flat(asked), said: [], wrote: [], commits: [], prs: [] });
  for await (const l of readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })) {
    let j; try { j = JSON.parse(l); } catch { continue; } if (!j || j.isSidechain || j.isMeta || j.attachment?.isMeta || j.isCompactSummary) continue;
    const c = j.message?.content, queued = j.attachment?.type === 'queued_command';
    if (j.type === 'assistant' && Array.isArray(c)) {
      for (const x of c) {
        if (x?.type === 'text' && bare(String(x.text))) { if (!now) begin(j, ''); now.said.push(hide(bare(x.text))); }
        else if (x?.type === 'tool_use' && now) {
          const i = x.input || {}, f = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(x.name) && (i.file_path || i.notebook_path), cmd = x.name === 'Bash' ? String(i.command || '') : '';
          const commit = /\bgit\b[^\n;&|]*\bcommit\b/.test(cmd), pr = /\bgh\s+pr\s+create\b/.test(cmd) || /^mcp__.*create_pull_request$/.test(x.name);
          if (f || commit || pr) waiting.set(x.id, { to: now, f, commit, pr, amend: /--amend\b/.test(cmd), heads: x.name === 'Edit' ? heads(i.new_string) : [], text: String(i.content || '') });
        }
      }
    } else if (j.type === 'user' || queued) {
      for (const r of Array.isArray(c) ? c.filter(x => x?.type === 'tool_result') : []) {
        const w = waiting.get(r.tool_use_id); if (!w) continue; waiting.delete(r.tool_use_id); if (r.is_error) continue; const said = textOf(r.content), at = Date.parse(j.timestamp) || w.to.at, made = j.toolUseResult?.type === 'create';
        if (w.f) w.to.wrote.push({ file: String(w.f), at, made, heads: made ? heads(w.text) : w.heads, blob: made ? crypto.createHash('sha1').update(`blob ${Buffer.byteLength(w.text)}\0${w.text}`).digest('hex') : '' });
        if (w.commit) for (const m of said.matchAll(/^\[[^\]\n]* ([0-9a-f]{7,40})\] (.*)$/gm)) w.to.commits.push({ h: m[1], text: hide(m[2]), at, amend: w.amend });
        const P = [...new Set(w.pr && said.match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g) || [])]; if (P.length === 1) w.to.prs.push({ url: P[0], at }); // more than one, and it is unclear which was opened
      }
      if (j.toolUseResult) continue; const w = whose(j, bare(textOf(queued ? j.attachment.prompt : c)));
      if (w) begin(j, w.owner || ''); if (w?.other) now.other = true; // its work is not the answer to what the owner said before it
    }
  }
  return L;
}
const heads = s => (String(s || '').match(/^#+ +.*$/gm) || []).map(h => flat(h.replace(/^#+/, '').replace(/[*_`]/g, '')));

/** The one exchange a saved turn is about, by its time and its words together. Unclear means none. */
export function match(L, turn) {
  const key = flat(turn.q).slice(0, 160), same1 = k => key.length < 160 ? k === key : k.startsWith(key); if (!key) return null; const F = L.filter(x => same1(x.key) && Math.abs(x.at - turn.at) <= NEAR), same = F.length > 1 ? F.filter(x => Math.abs(x.at - turn.at) < 1000) : F;
  return same.length === 1 ? same[0] : null;
}

export function makePast(cfg, sources) {
  const kept = new Map(), found = new Map();
  /** A chat the app already lists, by its ID. Nothing else can be read, and the page never gives a path. */
  async function chatAt(id) {
    const s = await sources.state(), c = s.chats.find(x => x.id === id) || [...s.topics, ...s.decisions, ...s.outcomes].find(x => x.chat === id); if (!c || !/^[\w-]+$/.test(id)) return null;
    let dirs = []; try { dirs = fs.readdirSync(cfg.chats); } catch { /* none kept */ } const file = dirs.map(d => path.join(cfg.chats, d, id + '.jsonl')).find(f => fs.existsSync(f));
    return { name: c.name && !c.chatName ? c.name : c.chatName, p: c.p, at: c.at, file };
  }
  async function read(file) {
    const { size, mtimeMs } = fs.statSync(file), v = `${size} ${mtimeMs}`; let k = kept.get(file);
    if (k?.v !== v) { k = { v, job: scan(file) }; k.job.catch(() => kept.delete(file)); } kept.delete(file); kept.set(file, k); if (kept.size > 6) kept.delete(kept.keys().next().value); return k.job;
  }
  const page = x => x && { id: x.id, at: x.at, asked: x.asked, said: x.said.join('\n\n'), other: !!x.other };

  /** One exchange in full, with the one before and after it. Without an ID, the end of the chat. */
  async function exchange(chat, id) {
    const c = await chatAt(chat); if (!c) return null; if (!c.file) return { name: c.name, p: c.p, at: c.at, gone: true };
    const L = await read(c.file), i = id ? L.findIndex(x => x.id === id) : L.length - 1, w = L.slice(Math.max(0, i - 1), i + 2); if (i < 0) return { name: c.name, p: c.p, at: c.at, lost: true };
    return { name: c.name, p: c.p, at: L[i].at, id: L[i].id, L: w.map(page), before: L[i - 2]?.id || '', after: L[i + 2]?.id || '' };
  }

  /** Everything on record behind one topic or decision. */
  async function about(id) {
    const s = await sources.state(), t = [...s.topics, ...s.decisions].find(x => x.id === id); if (!t?.chat) return null;
    const c = await chatAt(t.chat), turns = t.threads ? t.threads.flatMap(h => h.turns) : [{ at: t.at, q: t.q }]; if (!c?.file) return { gone: true };
    const L = await read(c.file), v = kept.get(c.file).v + JSON.stringify([turns, s.products.find(p => p.id === t.p)?.choices?.map(x => x.title)]), old = found.get(id); if (old?.v === v && Date.now() - old.at < 300_000) return old.job;
    const job = gather(L, turns, s, t.p); job.catch(() => found.delete(id)); found.set(id, { v, at: Date.now(), job }); return job;
  }
  async function gather(L, turns, s, pid) {
    const mine = turns.map(q => match(L, q)), M = new Set(mine.filter(Boolean)), from = Math.min(...[...M].map(x => x.at)), said = turns.map((q, n) => ({ at: q.at, id: mine[n]?.id || '', words: mine[n]?.asked.slice(0, 400) || '', more: mine[n]?.asked.length > 400 }));
    const p = s.products.find(x => x.id === pid), dir = p?.repoDir || p?.dir || (Object.hasOwn(cfg.companies, pid) ? path.join(cfg.root, pid) : ''), git = (...a) => dir ? out('git', ['-C', dir, '--literal-pathspecs', '-c', 'core.quotePath=false', ...a]) : '', repo = p?.repo || '', none = { said, decisions: [], prs: [], commits: [], files: [], later: { prs: [], commits: [] } };
    if (!M.size) return none;
    const tops = [...(p?.copies || []).map(x => x.dir), dir].filter(Boolean), inRepo = f => { const top = tops.filter(d => f.startsWith(d + path.sep)).sort((a, b) => b.length - a.length)[0]; return top ? path.relative(top, f).replace(/^\.(claude\/)?worktrees\/[^/]+\//, '') : ''; }; // a copy of the repo that is gone still says which file it was
    const look = async (h, more = {}) => { const [a, ...F] = (await git('show', '--no-renames', '--name-status', '--format=@%H%x09%ct%x09%P%x09%s', h, '--')).split('\n').filter(Boolean), [H, at, on, ...w] = (a || '').slice(1).split('\t'); return H ? { h: H, on, at: at * 1000, text: hide(w.join(' ')), files: F.map(x => x.split('\t')).map(([k, file]) => ({ file, k: k[0] })), ...more } : { h, files: [], lost: true, ...more }; };
    // Commits the chat made from here on. One made in another exchange belongs here too when it is the first to hold a file written in these
    let all = await Promise.all(L.flatMap(x => x.commits.map(k => ({ ...k, x }))).filter(k => k.at >= from).map(async k => ({ ...k, ...await look(k.h, { made: k.at, x: k.x }) })));
    all = all.filter(k => k.lost || !all.some(y => y.amend && y.on === k.on && y.made >= k.made && y.h !== k.h && all.indexOf(y) > all.indexOf(k))); // an amended commit stands on the same one as what it replaced
    const wrote = [...M].flatMap(x => x.wrote).map(w => ({ ...w, file: inRepo(w.file) })).filter(w => w.file), firsts = new Set(wrote.map(w => all.filter(k => k.made >= w.at && k.files.some(f => f.file === w.file)).sort((a, b) => a.made - b.made)[0]));
    // A file made here can be committed by hand later: the commit that added it, with the very same content
    for (const w of wrote.filter(w => w.made && !all.some(k => k.files.some(f => f.file === w.file)))) { const h = (await git('log', '--all', '--diff-filter=A', '--reverse', `--since=${Math.floor(w.at / 1000) - 1}`, '--format=%H', '--', w.file)).split('\n')[0]; if (h && (await git('rev-parse', `${h}:${w.file}`)).trim() === w.blob) { let k = all.find(y => y.h === h); if (!k) all.push(k = { ...await look(h), made: w.at }); firsts.add(k); } }
    all.sort((a, b) => b.made - a.made); const ours = all.filter(k => M.has(k.x) || firsts.has(k)), others = all.filter(k => !ours.includes(k)), theirs = L.filter(x => !M.has(x)).flatMap(x => x.prs).filter(x => x.at >= from), prs = new Map();
    const add = (url, x, held) => { const y = prs.get(url) || { url, n: +url.split('/').at(-1), title: '', state: '', at: 0 }; if (x?.title) Object.assign(y, { title: hide(x.title), state: x.merged_at ? 'Merged' : x.state === 'closed' ? 'Closed' : 'Open', at: Date.parse(x.created_at) || 0 }); y.held ||= held; prs.set(url, y); }, gh = async a => { try { return JSON.parse(await out('gh', ['api', a], { timeout: 10_000 })); } catch { return null; } };
    await Promise.all([...[...ours.slice(0, 8), ...others.slice(0, 6)].map(async k => { const on = repo && !k.lost ? await gh(`repos/${repo}/commits/${k.h}/pulls`) : null; k.url = repo && !k.lost && (Array.isArray(on) || await git('branch', '-r', '--contains', k.h)) ? `https://github.com/${repo}/commit/${k.h}` : ''; if (ours.includes(k) && Array.isArray(on)) for (const x of on) if (GITHUB.test(x.html_url)) add(x.html_url, x, true); }),
      ...[...[...M].flatMap(x => x.prs), ...theirs].map(async x => { const [o, r, , n] = x.url.split('/').slice(3), seen = await gh(`repos/${o}/${r}/pulls/${n}`); add(x.url, seen, !theirs.includes(x)); })]);
    // Files: written in these exchanges and in a commit, and the pictures and pages those commits added
    const files = new Map(); for (const k of ours) for (const f of k.files) if (files.has(f.file)) { if (f.k === 'A') files.get(f.file).made = true; } else if (!f.file.split('/').some(looksSecret) && (wrote.some(w => w.file === f.file) || M.has(k.x) && (path.extname(f.file).toLowerCase() in IMAGE || /\.html?$/i.test(f.file)))) files.set(f.file, { file: f.file, h: k.h, off: f.k === 'D', made: f.k === 'A', url: k.url ? `https://github.com/${repo}/blob/${k.h}/${f.file.split('/').map(encodeURIComponent).join('/')}` : '', picture: path.extname(f.file).toLowerCase() in IMAGE });
    const rank = f => f.picture ? 0 : /\.html?$/i.test(f.file) ? 1 : /\.md$/i.test(f.file) ? 2 : 3, F = [...files.values()].filter(f => !f.off).sort((a, b) => rank(a) - rank(b));
    const sub = p?.sub ? p.sub + '/' : '', alone = f => p.choices.filter(c => c.file === f).length === 1, names = (text, f) => new RegExp(`(^|[^\\w./-])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w/-])`).test(text);
    const decisions = (p?.choices || []).flatMap((c, i) => {
      const own = wrote.some(w => w.file === sub + c.file && files.has(w.file) && (alone(c.file) || w.heads.includes(flat(c.title)))), by = ours.some(k => !k.lost && (c.text.match(/\b[0-9a-f]{7,40}\b/g) || []).some(h => k.h.startsWith(h))) || F.some(f => f.made && [f.file, f.file.replace(sub, '')].some(x => x.includes('/') && names(c.text, x))) || [...prs.values()].some(x => x.held && c.text.includes(x.url) && !/^\d/.test(c.text.split(x.url)[1]));
      return own || by ? [{ i, title: c.title, status: (/(?:^|\n)[\s#>*_-]*status[\s:*_]*(accepted|superseded|deprecated|rejected|reversed|replaced)\b/i.exec(c.text) || [])[1]?.toLowerCase() || '' }] : [];
    });
    const shown = k => ({ h: k.h, at: k.at || k.made, text: k.text, url: k.url || '' }), P = [...prs.values()].map(x => ({ ...x, here: !!p?.prs?.some(y => y.url === x.url) }));
    return { said, decisions, prs: P.filter(x => x.held), commits: ours.map(shown), files: F, later: { prs: P.filter(x => !x.held), commits: others.map(shown) } };
  }

  return {
    exchange, about,
    /** A picture a page lists, by its place in the list, as it was in the commit that holds it. */
    async picture(id, n) {
      const s = await sources.state(), t = [...s.topics, ...s.decisions].find(x => x.id === id), f = t && (await about(id))?.files?.[n], p = s.products.find(x => x.id === t?.p); if (!f?.picture) return null;
      const data = await out('git', ['-C', p?.repoDir || p?.dir || path.join(cfg.root, t.p), 'show', `${f.h}:${f.file}`], { encoding: 'buffer' }); return data.length ? { data, type: IMAGE[path.extname(f.file).toLowerCase()] } : null;
    },
    /** The same for an assistant: the records, and the exchanges in full. */
    async tell(id) {
      const s = await sources.state(), t = [...s.topics, ...s.decisions].find(x => x.id === id); if (!t) { const e = await exchange(...id.split('|')); if (!e) throw new Error('No such topic, decision or past chat.'); return JSON.stringify(e); }
      const r = await about(id), c = r && !r.gone && await chatAt(t.chat), L = c ? await read(c.file) : [], p = s.products.find(x => x.id === t.p);
      return JSON.stringify({ ...JSON.parse(JSON.stringify({ name: t.name || t.text, chat: t.chatName || 'none', ended: t.outcome || t.result }, safe)), product: p?.name || '', date: new Date(t.at).toDateString(), noLongerTrue: t.state === 'reversed' || undefined, transcript: !r || r.gone ? 'No longer on this computer' : undefined,
        ...(r && !r.gone && { decisionsInRepo: r.decisions.map(d => ({ title: d.title, status: d.status, file: p.choices[d.i].file })), pullRequests: r.prs, commits: r.commits, files: r.files.map(f => ({ file: f.file, url: f.url })), laterInTheSameChat: r.later, said: r.said.map(x => { const e = L.find(y => x.id && y.id === x.id); return e ? { at: new Date(e.at).toISOString(), owner: e.asked.slice(0, 4000), agent: e.said.join('\n\n').slice(-8000) } : { at: new Date(x.at).toISOString(), note: 'Could not be matched to one message for certain' }; }) }) });
    },
  };
}
