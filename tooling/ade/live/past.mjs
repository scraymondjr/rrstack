// What is on record behind a past topic or decision: the exact exchanges in its chat, and the commits, pull requests, decisions and files that came of them.
// A chat's own file can be tens of megabytes, so it is read as a stream, only when a page asks, and what was found is kept until the file changes.
// A link is made only when a command the chat ran, a file it wrote, or a commit says so. Never from similar words or dates alone.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { looksSecret, SECRET } from './inventory.mjs';
import { statusIn } from './decisions.mjs';
import { out } from './sources.mjs';

const LEFT = '[left out: looks like a secret]', NEAR = 120_000, IMAGE = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const REPO = String.raw`https:\/\/github\.com\/[A-Za-z0-9][\w-]{0,38}\/(?!\.{1,2}\/)[\w.-]{1,100}`, NUMBER = String.raw`[1-9]\d{0,9}\b`, GITHUB = new RegExp(`(${REPO}\\/(?:pull|issues)\\/${NUMBER})`), PULL = new RegExp(`${REPO}\\/pull\\/${NUMBER}`, 'g'), HOME = /(^|[\s("'`[])(?:~|\/(?:Users|home|private|tmp|var|opt|Volumes))\/[^\s`"'),;:\]|]*/g;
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
/** What the person wrote, without what this app or a page put in front of it. */
const typed = s => s.replace(/^<artifact-view-context[\s>][^]*?<\/artifact-view-context>\s*/, '').replace(/^\[The person is looking at: [^\n]*Today is \w{3} \w{3} \d\d \d{4}\]\n\n(?:\[The person marked a place on this picture: [^\n]*\]\n\n)?(?:\[Earlier in this thread\]\n[^]*?\n\n\[Now\]\n)?/, '');
// The app's own first words to a lead, and its tasks for agents
const BRIEF = /^(?:From the ADE:|Another Claude session sent|You are the (?:strategy lead for|lead for one project in) [^\n]*?\. You talk with the owner about |(?:Goal for [^\n]+: [^]*?\n\n)?Your task: [^\n]+\n[^]*?\n\nRules:\n- )/;
/** What a message in the record is: the owner's words, a message from someone else, or '' for the app's own notes. */
function whose(j, text) {
  const cmd = /^<command-(?:name|message)>/.test(text) && [/<command-name>([^<]*)/, /<command-args>([^<]*)/].map(re => re.exec(text)?.[1].trim()).filter(Boolean).join(' '); if (cmd) return { owner: cmd };
  if (!text || /^(<(task-notification|local-command|bash-)|This session is being continued|\[Request interrupted)/.test(text)) return null;
  const kind = (j.origin ?? j.attachment?.origin)?.kind; text = typed(text); // a program can write as 'human', so a message that starts with a tag is never the owner's, unless it is something they pasted in
  return kind && kind !== 'human' || /^(<pasted_content[^>]*>\s*)?<hc[\s>]/.test(text) || /^<[a-z]/i.test(text) && !/^<pasted_content/.test(text) || BRIEF.test(text) ? { other: true } : { owner: text };
}
export { whose, bare, textOf };

const T = `(?:[^\\s"';&|]|"(?:\\\\[^]|[^"\\\\])*"|'[^']*')+`, HERE = n => `<<-?\\s*\\\\?['"]?(\\w+)['"]?[^\\n]*\\n([^]*?)\\n\\s*\\${n}\\b`;
const GIT = `(?:^|[;&|(\\n])\\s*cd\\s+(${T})|\\bgit((?:\\s+-[cC]\\s+${T}|\\s+(?!-[cC]\\s)--?[\\w-]+(?:=${T})?)*)\\s+commit(?![\\w-])(?:\\s+(?!-\\w*[mF]|--message|--file)${T})*`;
const VALUE = `(?:"?\\$\\(cat ${HERE(1)}|"((?:\\\\[^]|[^"\\\\])*)"|'([^']*)'|([^\\s"';&|]+))`, WORDS = `\\s+(?:(?:-\\w*?m|--message)[\\s=]*${VALUE}|(?:-\\w*?F|--file)[\\s=]*-\\s*${HERE(6)})`;
const first = w => flat((w?.[2] ?? w?.[3]?.replace(/\\(["\\$`])/g, '$1') ?? w?.[4] ?? w?.[5] ?? w?.[7] ?? '').trim().split(/\n\s*\n/)[0]);
/** Each commit a command makes: the folder it runs in, and its first line. Empty when the command does not say. */
export function commitsIn(cmd, cwd) {
  const L = [], git = new RegExp(GIT, 'g'), words = new RegExp(WORDS, 'y'), to = (dir, f) => { f = f.replace(/^~(?=\/|$)/, os.homedir()).replace(/["']/g, ''); return !/[$`]/.test(f) && (dir || path.isAbsolute(f)) ? path.resolve(dir, f) : ''; }, set = (s, at) => { const v = /^\$\{?(\w+)\}?$/.exec(s)?.[1]; return v ? first([...cmd.slice(0, at).matchAll(new RegExp(`(?:^|[\\s;&(])${v}=${VALUE}`, 'g'))].at(-1)) : s; }; let dir = cwd || ''; // a message kept in a variable the same command set
  for (let m; (m = git.exec(cmd));) {
    if (m[1]) { dir = to(dir, m[1]); continue; } words.lastIndex = git.lastIndex; const w = words.exec(cmd); if (w) git.lastIndex = words.lastIndex;
    L.push({ dir: [...m[2].matchAll(new RegExp(`\\s-C\\s+(${T})`, 'g'))].reduce((d, x) => to(d, x[1]), dir), text: set(first(w), m.index) });
  }
  return L;
}

/** Read a chat's file once: each exchange with its words, and what its commands and edits left behind. */
export async function scan(file) {
  const L = [], waiting = new Map(), unsigned = []; let now = null, signs = false;
  const begin = (j, asked) => L.push(now = { id: String(j.uuid || ''), at: Date.parse(j.timestamp) || 0, asked: hide(asked), key: flat(asked), said: [], wrote: [], commits: [], prs: [] });
  for await (const l of readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })) {
    let j; try { j = JSON.parse(l); } catch { continue; } if (!j || j.isSidechain || j.isMeta || j.attachment?.isMeta || j.isCompactSummary) continue;
    const c = j.message?.content, queued = j.attachment?.type === 'queued_command';
    if (j.type === 'assistant' && Array.isArray(c)) {
      for (const x of c) {
        if (x?.type === 'text' && bare(String(x.text))) { if (!now) begin(j, ''); now.said.push(hide(bare(x.text))); }
        else if (x?.type === 'tool_use' && now) {
          const i = x.input || {}, f = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(x.name) && (i.file_path || i.notebook_path), cmd = x.name === 'Bash' ? String(i.command || '') : '';
          const commit = commitsIn(cmd, j.cwd), pr = /\bgh\s+pr\s+create\b/.test(cmd) || /^mcp__.*create_pull_request$/.test(x.name);
          if (f || commit.length || pr) waiting.set(x.id, { to: now, from: Date.parse(j.timestamp) || now.at, f, commit, pr, amend: /--amend\b/.test(cmd), heads: x.name === 'Edit' ? heads(i.new_string) : [], text: String(i.content || '') });
        }
      }
    } else if (j.type === 'user' || queued) {
      for (const r of Array.isArray(c) ? c.filter(x => x?.type === 'tool_result') : []) {
        const w = waiting.get(r.tool_use_id); if (!w) continue; waiting.delete(r.tool_use_id); if (r.is_error && !w.commit.length) continue; const said = textOf(r.content), at = Date.parse(j.timestamp) || w.to.at, made = j.toolUseResult?.type === 'create';
        if (w.f) w.to.wrote.push({ file: String(w.f), at, made, heads: made ? heads(w.text) : w.heads, blob: made ? Object.fromEntries(['sha1', 'sha256'].map(h => [h, crypto.createHash(h).update(`blob ${Buffer.byteLength(w.text)}\0${w.text}`).digest('hex')])) : null });
        const told = w.commit.length ? [...said.matchAll(/^\[[^\]\n]* ([0-9a-f]{7,40})\] (.*)$/gm)] : [];
        for (const m of told) w.to.commits.push({ h: m[1], text: hide(m[2]), at, amend: w.amend, dir: (w.commit.find(k => k.text === flat(m[2])) || w.commit[0]).dir });
        for (const k of w.commit) if (k.text && !told.some(m => flat(m[2]) === k.text)) w.to.commits.push({ quiet: k.text, dir: k.dir, from: w.from, at, amend: w.amend }); // a quiet commit prints nothing, so it is looked up in the repo
        const P = [...new Set(w.pr && !r.is_error && said.match(PULL) || [])]; if (P.length === 1) w.to.prs.push({ url: P[0], at }); // more than one, and it is unclear which was opened
      }
      if (j.toolUseResult) continue; const w = whose(j, bare(textOf(queued ? j.attachment.prompt : c)));
      if (w) begin(j, w.owner || ''); if (w?.other) now.other = true; // its work is not the answer to what the owner said before it
      if (j.origin || j.attachment?.origin) signs = true; else if (w?.owner && !/^<command-/.test(bare(textOf(queued ? j.attachment.prompt : c)))) unsigned.push(now); // commands never say who typed them
    }
  }
  if (signs) for (const x of unsigned) Object.assign(x, { asked: '', key: '', other: 'unknown' }); // this chat records who wrote each message, and for these it does not say
  return L;
}
const heads = s => (String(s || '').match(/^#+ +.*$/gm) || []).map(h => flat(h.replace(/^#+/, '').replace(/[*_`]/g, '')));

/** The decisions written in a Markdown file: headings with a number such as D-7 or ADR 7, or else each main heading of a file kept for decisions. */
export function entries(file, text) {
  let code = false; const L = text.split('\n'), H = L.flatMap((l, n) => { if (/^\s*(```|~~~)/.test(l)) code = !code; const m = !code && /^(#{1,6}) +(.+)/.exec(l); return m ? [{ n, deep: m[1].length, title: m[2].replace(/[*_`]/g, '').trim() }] : []; });
  const coded = H.filter(h => /^\W*((D|DR|DEC|ADR)-\d+\b|(ADR|Decision) #?\d+\b|Decision:)/i.test(h.title)), own = /(^|\/)(decisions?|adrs?)(\.md$|\/(?!readme)[^/]+\.md$)/i.exec(file), E = coded.length || !own ? coded : H.filter(h => h.deep === (own[3][0] === '/' ? 1 : 2));
  return E.map(h => ({ title: h.title, text: L.slice(h.n + 1, H.find(x => x.n > h.n && (x.deep <= h.deep || E.includes(x)))?.n).join('\n').trim() }));
}

/** The one exchange a saved turn is about, by its time and its words together. Unclear means none. */
export function match(L, turn) {
  const key = flat(typed(String(turn.q || ''))).slice(0, 160), same1 = k => key.length < 160 ? k === key : k.startsWith(key); if (!key) return null; const F = L.filter(x => same1(x.key) && Math.abs(x.at - turn.at) <= NEAR), same = F.length > 1 ? F.filter(x => Math.abs(x.at - turn.at) < 1000) : F;
  return same.length === 1 ? same[0] : null;
}

export function makePast(cfg, sources) {
  const kept = new Map(), found = new Map(), asked = new Map();
  /** What GitHub says, asked once: for good when it is all merged, else for five minutes. */
  const gh = a => {
    const old = asked.get(a); if (old && (old.done || Date.now() - old.at < 300_000)) return old.job; const k = { at: Date.now(), done: false }; asked.set(a, k);
    return k.job = out('gh', ['api', a], { timeout: 10_000 }).then(s => { const x = JSON.parse(s), L = [x].flat(); k.done = !!L.length && L.every(y => y?.merged_at); return x; }).catch(() => null);
  };
  /** A chat the app already lists, by its ID. Nothing else can be read, and the page never gives a path. */
  async function chatAt(id) {
    const s = await sources.state(), c = s.chats.find(x => x.id === id) || [...s.topics, ...s.decisions, ...s.outcomes].find(x => x.chat === id); if (!c || !/^[\w-]+$/.test(id)) return null;
    return { name: c.name && !c.chatName ? c.name : c.chatName, p: c.p, at: c.at, file: fileOf(id) };
  }
  function fileOf(id) { let dirs = []; try { dirs = fs.readdirSync(cfg.chats); } catch { /* none kept */ } return dirs.map(d => path.join(cfg.chats, d, id + '.jsonl')).find(f => fs.existsSync(f)); }
  /** The commits each exchange with a decision made, by the exchange's turn, for commits that added a written decision. Read behind the page, and only chats that were open when one was made. */
  const known = new Map(); let tied = new Map(), busy = false, last = 0;
  function ties() { if (!busy && Date.now() > last + 60_000) { busy = true; tie().catch(e => console.error(e)).finally(() => { busy = false; last = Date.now(); }); } return tied; }
  async function tie() {
    const s = await sources.state(), now = new Map();
    for (const p of s.products) {
      const E = [...new Map((p.choices || []).filter(c => c.added).map(c => [c.added.h, c.added])).values()], C = new Map(); if (!E.length) continue;
      for (const d of s.decisions) if (d.p === p.id && d.chat && d.q && /^[\w-]+$/.test(d.chat)) C.set(d.chat, new Map(C.get(d.chat)).set(d.id.slice(0, d.id.lastIndexOf('-')), d));
      for (const [chat, turns] of C) {
        const from = Math.min(...[...turns.values()].map(d => d.at)) - NEAR, after = E.filter(e => e.at >= from), file = after.length && fileOf(chat); if (!file) continue;
        const end = fs.statSync(file).mtimeMs + NEAR, fit = after.filter(e => e.at <= end), v = JSON.stringify([fit.map(e => e.h), [...turns.keys()]]); if (!fit.length) continue;
        if (known.get(chat)?.v !== v) { const L = await scan(file); known.set(chat, { v, L: [...turns].map(([id, d]) => [id, (match(L, d)?.commits || []).flatMap(k => fit.filter(e => k.h ? e.h.startsWith(k.h) : e.text === k.quiet && e.at >= k.from - 1000 && e.at <= k.at + 5000).map(e => e.h))]) }); }
        for (const [id, L] of known.get(chat).L) if (L.length) now.set(id, [...new Set(L)]);
      }
    }
    tied = now;
  }
  function read(file) {
    const { size, mtimeMs } = fs.statSync(file), v = `${size} ${mtimeMs}`; let k = kept.get(file);
    if (k?.v !== v) { k = { v, job: scan(file) }; k.job.catch(() => kept.delete(file)); } kept.delete(file); kept.set(file, k); if (kept.size > 6) kept.delete(kept.keys().next().value); return k;
  }
  const page = x => x && { id: x.id, at: x.at, asked: x.asked, said: x.said.join('\n\n'), other: x.other || false };

  /** One exchange in full, with the one before and after it. Without an ID, the end of the chat. */
  async function exchange(chat, id) {
    const c = await chatAt(chat); if (!c) return null; if (!c.file) return { name: c.name, p: c.p, at: c.at, gone: true };
    const L = await read(c.file).job, i = id ? L.findIndex(x => x.id === id) : L.length - 1, w = L.slice(Math.max(0, i - 1), i + 2); if (i < 0) return { name: c.name, p: c.p, at: c.at, lost: true };
    return { name: c.name, p: c.p, at: L[i].at, id: L[i].id, L: w.map(page), before: L[i - 2]?.id || '', after: L[i + 2]?.id || '' };
  }

  /** Everything on record behind one topic or decision. */
  async function about(id) {
    const s = await sources.state(), t = [...s.topics, ...s.decisions].find(x => x.id === id); if (!t?.chat) return null;
    const c = await chatAt(t.chat), turns = t.threads ? t.threads.flatMap(h => h.turns) : [{ at: t.at, q: t.q }]; if (!c?.file) return { gone: true };
    const k = read(c.file), L = await k.job, v = k.v + JSON.stringify([turns, s.products.find(p => p.id === t.p)?.choices?.map(x => x.title)]), old = found.get(id); if (old?.v === v && Date.now() - old.at < 300_000) return old.job;
    const job = gather(L, turns, s, t.p); job.catch(() => found.delete(id)); found.set(id, { v, at: Date.now(), job }); return job;
  }
  async function gather(L, turns, s, pid) {
    const mine = turns.map(q => match(L, q)), M = new Set(mine.filter(Boolean)), from = Math.min(...[...M].map(x => x.at)), said = turns.map((q, n) => ({ at: q.at, id: mine[n]?.id || '', words: mine[n]?.asked.slice(0, 400) || '', more: mine[n]?.asked.length > 400 }));
    const p = s.products.find(x => x.id === pid), dir = p?.repoDir || p?.dir || (Object.hasOwn(cfg.companies, pid) ? path.join(cfg.root, pid) : ''), git = (...a) => dir ? out('git', ['-C', dir, '--literal-pathspecs', '-c', 'core.quotePath=false', ...a]) : '', repo = p ? p.repo || '' : (/github\.com[:/](.+?)(?:\.git)?\s*$/.exec(await git('remote', 'get-url', 'origin')) || [])[1] || '', none = { said, decisions: [], prs: [], commits: [], files: [], later: { prs: [], commits: [] } };
    if (!M.size) return none;
    const tops = [dir, ...[...(await git('worktree', 'list', '--porcelain')).matchAll(/^worktree (.+)$/gm)].map(x => x[1])].filter(Boolean), inRepo = f => { const d = tops.filter(d => f.startsWith(d + path.sep)).sort((a, b) => b.length - a.length)[0]; if (!d) return { top: '', file: '' }; const gone = /^\.(claude\/)?worktrees\/[^/]+(?=\/)/.exec(path.relative(d, f))?.[0], top = gone ? path.join(d, gone) : d; return { top, file: path.relative(top, f) }; }, topOf = d => d ? inRepo(path.join(d, 'x')).top : ''; // a copy of the repo that is gone still says which file it was
    const look = async (h, more = {}) => { const [a, ...F] = (await git('show', '--no-renames', '--name-status', '--format=@%H%x09%ct%x09%P%x09%s', h, '--')).split('\n').filter(Boolean), [H, at, on, ...w] = (a || '').slice(1).split('\t'); return H ? { h: H, on, at: at * 1000, text: hide(w.join(' ')), files: F.map(x => x.split('\t')).map(([k, file]) => ({ file, k: k[0] })), ...more } : { h, files: [], lost: true, ...more }; };
    // Commits the chat made from here on. One made in another exchange belongs here too when it is the first to hold a file written in these
    let made = L.flatMap(x => x.commits.map(k => ({ ...k, x, top: topOf(k.dir) }))).filter(k => k.at >= from);
    if (made.some(k => k.quiet && k.top)) { // the same first line, in this repo, in the seconds the command ran. More than one, and it is unclear which
      const log = (await git('log', '--all', `--since=${Math.floor(from / 1000) - 1}`, '--format=%H%x09%at%x09%ct%x09%s')).split('\n').map(l => l.split('\t')).map(([h, a, c, ...s]) => ({ h, times: [a * 1000, c * 1000], text: flat(s.join(' ')) }));
      for (const k of made) if (k.quiet && k.top) { const fit = log.filter(y => y.text === k.quiet && y.times.some(t => t >= k.from - 1000 && t <= k.at + 5000)); if (fit.length === 1) k.h = fit[0].h; }
    }
    made = made.filter(k => k.h);
    let all = await Promise.all(made.map(async k => ({ ...k, ...await look(k.h, { made: k.at, x: k.x }) })));
    all = all.filter((k, n) => all.findIndex(y => y.h === k.h) === n);
    all = all.filter(k => k.lost || !all.some(y => y.amend && y.on === k.on && y.made >= k.made && y.h !== k.h && all.indexOf(y) > all.indexOf(k))); // an amended commit stands on the same one as what it replaced
    const wrote = [...M].flatMap(x => x.wrote).map(w => ({ ...w, ...inRepo(w.file) })).filter(w => w.file), firsts = new Set(), checks = new Map(), tied = new Map();
    // The first commit after a write, made in the same copy of the repo, when no one else's commit under it took the file first
    for (const w of wrote) { const k = all.filter(k => k.top === w.top && k.made >= w.at && k.files.some(f => f.file === w.file)).sort((a, b) => a.made - b.made)[0]; if (k) { const id = k.h + w.file, c = checks.get(id) || { k, L: [], at: 0 }; checks.set(id, c); c.L.push(w); c.at = Math.max(c.at, w.at); } }
    await Promise.all([...checks.values()].map(async ({ k, L, at }) => { if ((await git('log', `--since=${Math.floor(at / 1000)}`, '--format=%H', k.h, '--', L[0].file)).trim().split('\n').at(-1) === k.h) { firsts.add(k); L.forEach(w => tied.set(w, k)); } }));
    // A file made here can be committed by hand later: the commit that added it, with the very same content
    const hash = (await git('rev-parse', '--show-object-format')).trim() || 'sha1';
    for (const w of wrote.filter(w => w.made && !all.some(k => k.files.some(f => f.file === w.file)))) { const h = (await git('log', '--all', '--diff-filter=A', '--reverse', `--since=${Math.floor(w.at / 1000) - 1}`, '--format=%H', '--', w.file)).split('\n')[0]; if (h && (await git('rev-parse', `${h}:${w.file}`)).trim() === w.blob[hash]) { let k = all.find(y => y.h === h); if (!k) all.push(k = { ...await look(h), made: w.at }); firsts.add(k); tied.set(w, k); } }
    all.sort((a, b) => b.made - a.made); const ours = all.filter(k => M.has(k.x) || firsts.has(k)), others = all.filter(k => !ours.includes(k)), theirs = L.filter(x => !M.has(x)).flatMap(x => x.prs).filter(x => x.at >= from), prs = new Map();
    const add = (url, x, held) => { const y = prs.get(url) || { url, n: +url.split('/').at(-1), title: '', state: '', at: 0 }; if (x?.title) Object.assign(y, { title: hide(x.title), state: x.merged_at ? 'Merged' : x.state === 'closed' ? 'Closed' : 'Open', at: Date.parse(x.created_at) || 0 }); y.held ||= held; prs.set(url, y); };
    await Promise.all([...[...ours.slice(0, 8), ...others.slice(0, 6)].map(async k => { const on = repo && !k.lost ? await gh(`repos/${repo}/commits/${k.h}/pulls`) : null; k.url = repo && !k.lost && (Array.isArray(on) || await git('branch', '-r', '--contains', k.h)) ? `https://github.com/${repo}/commit/${k.h}` : ''; if (ours.includes(k) && Array.isArray(on)) for (const x of on) if (GITHUB.test(x.html_url)) add(x.html_url, x, true); }),
      ...[...[...M].flatMap(x => x.prs), ...theirs].map(async x => { const [o, r, , n] = x.url.split('/').slice(3), seen = await gh(`repos/${o}/${r}/pulls/${n}`); add(x.url, seen, !theirs.includes(x)); })]);
    // Files: written in these exchanges and in a commit, and the pictures and pages those commits added
    const files = new Map(); for (const k of ours) for (const f of k.files) if (files.has(f.file)) { if (f.k === 'A') files.get(f.file).made = true; } else if (!f.file.split('/').some(looksSecret) && ([...tied].some(([w, t]) => w.file === f.file && (t === k || k.top && t.top === k.top)) || M.has(k.x) && (path.extname(f.file).toLowerCase() in IMAGE || /\.html?$/i.test(f.file)))) files.set(f.file, { file: f.file, h: k.h, off: f.k === 'D', made: f.k === 'A', onlyHere: k.url === '' && !!repo && !k.lost, url: k.url ? `https://github.com/${repo}/blob/${k.h}/${f.file.split('/').map(encodeURIComponent).join('/')}` : '', picture: path.extname(f.file).toLowerCase() in IMAGE });
    const rank = f => f.picture ? 0 : /\.html?$/i.test(f.file) ? 1 : /\.md$/i.test(f.file) ? 2 : 3, F = [...files.values()].filter(f => !f.off).sort((a, b) => rank(a) - rank(b));
    const sub = p?.sub ? p.sub + '/' : '', alone = f => p.choices.filter(c => c.file === f).length === 1, names = (text, f) => new RegExp(`(^|[^\\w./-])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w/-])`).test(text);
    // Last names count only when no other file in the repo has the same one
    const all1 = F.some(f => f.made) ? (await git('ls-tree', '-r', '--name-only', 'HEAD')).split('\n') : [], lone = f => !all1.some(x => x !== f && path.basename(x) === path.basename(f)), called = F.filter(f => f.made).flatMap(f => [f.file, f.file.replace(sub, ''), lone(f.file) ? path.basename(f.file) : '/'].filter((x, n) => x !== '/' && (n === 2 || x.includes('/'))));
    const ties = text => (text.match(/\b[0-9a-f]{7,64}\b/g) || []).find(h => ours.some(k => !k.lost && k.h.startsWith(h))) || called.find(x => names(text, x)) || [...prs.values()].find(x => x.held && text.split(x.url).slice(1).some(t => !/^\d/.test(t)))?.url.replace(/.*\/pull\//, 'pull request ');
    // Naming one of these is not enough to come from it: the entry itself was added or changed in one of these commits
    const at1 = new Map(), was = (h, f) => { const k = `${h}:${f}`; if (!at1.has(k)) at1.set(k, h ? git('show', k) : ''); return at1.get(k); };
    const changed = async (file, entry) => { for (const k of ours) if (k.files.some(f => f.file === file)) { const now = entry(await was(k.h, file)); if (now && now !== entry(await was(k.on.split(' ')[0], file))) return true; } return false; };
    const code = t => (/^\W*((?:(?:d|dr|dec|adr|decision)[- ]#?)?\d+)\b/i.exec(t)?.[1] || flat(t.replace(/[*_`]/g, ''))).toLowerCase(), named = by => path.basename(by || '');
    const decisions = (await Promise.all((p?.choices || []).map(async (c, i) => {
      const own = wrote.some(w => w.file === sub + c.file && tied.has(w) && (alone(c.file) || w.heads.includes(flat(c.title))));
      const by = ties(c.text), came = (own || by) && await changed(sub + c.file, t => alone(c.file) ? t : t.split(/^(?=## )/m).find(x => /^## /.test(x) && code(x.split('\n')[0].slice(3)) === code(c.title)));
      return came || by ? [{ i, title: c.title, status: statusIn(c.text), names: named(by), related: !came }] : [];
    }))).flat();
    // Decisions kept in any other tracked Markdown file: the entry that names one of these files or commits
    const terms = [...new Set([...called, ...ours.filter(k => !k.lost).map(k => k.h.slice(0, 7))])].slice(0, 60), docs = terms.length ? (await git('grep', '-lzIF', ...terms.flatMap(x => ['-e', x]), 'HEAD')).split('\0').map(f => f.slice(5)).filter(f => /\.md$/i.test(f) && !p?.choices?.some(c => sub + c.file === f)) : [];
    for (const file of docs.slice(0, 20)) for (const e of entries(file, await git('show', `HEAD:${file}`))) { const by = ties(`${e.title}\n${e.text}`); if (by) decisions.push({ title: hide(e.title), status: statusIn(e.text), file, names: named(by), related: !await changed(file, t => entries(file, t).find(x => code(x.title) === code(e.title))?.text), text: hide(e.text).slice(0, 6000) }); }
    const shown = k => ({ h: k.h, at: k.at || k.made, text: k.text, url: k.url || '', onlyHere: k.url === '' && !!repo && !k.lost }), P = [...prs.values()].map(x => ({ ...x, here: !!p?.prs?.some(y => y.url === x.url) }));
    return { said, decisions, prs: P.filter(x => x.held), commits: ours.map(shown), files: F, later: { prs: P.filter(x => !x.held), commits: others.map(shown) } };
  }

  return {
    exchange, about, ties,
    /** A picture a page lists, by its place in the list, as it was in the commit that holds it. */
    async picture(id, n) {
      const s = await sources.state(), t = [...s.topics, ...s.decisions].find(x => x.id === id), f = t && (await about(id))?.files?.[n], p = s.products.find(x => x.id === t?.p); if (!f?.picture) return null;
      const data = await out('git', ['-C', p?.repoDir || p?.dir || path.join(cfg.root, t.p), 'show', `${f.h}:${f.file}`], { encoding: 'buffer' }); return data.length ? { data, type: IMAGE[path.extname(f.file).toLowerCase()] } : null;
    },
    /** The same for an assistant: the records, and the exchanges in full. */
    async tell(id) {
      const s = await sources.state(), t = [...s.topics, ...s.decisions].find(x => x.id === id); if (!t) { const e = await exchange(...id.split('|')); if (!e) throw new Error('No such topic, decision or past chat.'); return JSON.stringify(e); }
      const r = await about(id), c = r && !r.gone && await chatAt(t.chat), L = c ? await read(c.file).job : [], p = s.products.find(x => x.id === t.p);
      return JSON.stringify({ ...JSON.parse(JSON.stringify({ name: t.name || t.text, chat: t.chatName || 'none', ended: t.outcome || t.result }, safe)), product: p?.name || '', date: new Date(t.at).toDateString(), noLongerTrue: t.state === 'reversed' || undefined, transcript: !r || r.gone ? 'No longer on this computer' : undefined,
        ...(r && !r.gone && { ...Object.fromEntries([['decisionsInRepo', false], ['relatedDecisions', true]].map(([k, related]) => [k, r.decisions.filter(d => d.related === related).map(d => ({ title: d.title, status: d.status, file: d.file || p.choices[d.i].file, names: d.names || undefined, text: d.text }))])), pullRequests: r.prs, commits: r.commits, files: r.files.map(f => ({ file: f.file, url: f.url })), laterInTheSameChat: r.later, said: r.said.map(x => { const e = L.find(y => x.id && y.id === x.id); return e ? { at: new Date(e.at).toISOString(), owner: e.asked.slice(0, 4000), agent: e.said.join('\n\n').slice(-8000) } : { at: new Date(x.at).toISOString(), note: 'Could not be matched to one message for certain' }; }) }) });
    },
  };
}
