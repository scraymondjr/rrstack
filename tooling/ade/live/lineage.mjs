// Why a task, goal or checklist exists: what the owner said, what the agent found and asked, what the owner answered, and what happened since.
// It comes from the chat and moment kept when it was made, or else from the tool call whose result gave this item its ID. Never from similar words.
// A chat does not say whether words were a request, so the owner's own are shown, and "proposed this itself" is said only when no message of theirs led to it.
import fs from 'node:fs';
import path from 'node:path';
import { hide } from './past.mjs';
import { out, question } from './sources.mjs';

const MOST = 4, flat = s => String(s || '').replace(/\s+/g, ' ').trim(), cut = (s, n) => s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s;
const clean = s => flat(s.replace(/^(\s*#+\s.*[^\s.?!:])\s*$/gm, '$1:').replace(/^\s*(?:#+|>|[-*•])\s+/gm, '').replace(/\*\*|`/g, '')), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** What to keep about an item when an agent asks for it. */
export const cause = (a, more) => ({ at: Date.now(), ...more, why: flat(a?.why).slice(0, 400), after: flat(a?.after).slice(0, 300) });

/** The tool call in a chat's file whose result gave this ID, at the moment the item was made. Without a moment, only a result that says it was added. */
export async function callsFor(file, id, at) {
  const f = await fs.promises.open(file); try { const { buffer, bytesRead } = await f.read(Buffer.alloc(65_536), 0, 65_536, 0), t = /"timestamp":"([^"]+)"/.exec(buffer.toString('utf8', 0, bytesRead)); if (at && t && Date.parse(t[1]) > at) return []; } finally { await f.close(); } // it began later
  const b = await fs.promises.readFile(file), L = [], end = i => { const n = b.indexOf(10, i); return n < 0 ? b.length : n; }, line = i => { try { return JSON.parse(b.toString('utf8', b.lastIndexOf(10, i) + 1, end(i))); } catch { return null; } };
  const own = new RegExp(`(?<![\\w-])${esc(id)}(?![\\w-])`), made = new RegExp(`\\(${esc(id)}\\)[. ]|Started ${esc(id)} with|"list":"${esc(id)}"`);
  for (let i = -1; (i = b.indexOf(id, i + 1)) >= 0; i = end(i)) {
    const j = line(i), c = j?.message?.content; if (j?.type !== 'user' || j.isSidechain || !Array.isArray(c)) continue;
    for (const r of c.filter(x => x?.type === 'tool_result' && !x.is_error)) {
      const said = typeof r.content === 'string' ? r.content : (r.content || []).map(x => x?.text || '').join('\n'); if (!own.test(said)) continue;
      for (let k = -1; (k = b.indexOf(`"${r.tool_use_id}"`, k + 1)) >= 0; k = end(k)) {
        const u = line(k), use = u?.type === 'assistant' && u.message.content.find(x => x?.type === 'tool_use' && x.id === r.tool_use_id); if (!use) continue;
        if (at ? Date.parse(u.timestamp) <= at && at <= Date.parse(j.timestamp) : /^Added the project\b/m.test(said)) L.push({ call: use.id, at: Date.parse(u.timestamp), made: made.test(said), goal: use.input?.goal }); break;
      }
    }
  }
  return L.some(x => x.made) ? L.filter(x => x.made) : L;
}

/** An agent's last full message, as the app reads it elsewhere: a short note after it does not hide it. */
function ending(T) { const last = T.at(-1) || '', main = T.findLast(t => t.length > 400 || /^\s*(#|\d+\.|>|\|)/m.test(t)) || last, text = [last, main].find(question) || main; return { text, n: T.lastIndexOf(text), ask: clean(question(text)) }; }
const mine = x => !!x.asked && !x.other;
/** The part of a chat behind one call: back to the owner's last message that did not answer a question. `n`: how much the agent had said by then. */
export function trail(L, k, n, at) {
  const x = L[k], asks = y => question(ending(y === x ? y.said.slice(0, n) : y.said).text); let from = k, much = 1, more = false;
  while (mine(L[from])) { const i = L.slice(0, from).findLastIndex(mine); if (i < 0 || !L.slice(i, from).some(asks)) break; if (much++ === MOST) { more = true; break; } from = i; }
  const steps = [], picked = x.asks.filter(a => a.at <= at), add = (who, y, words, at, more = {}) => { if (words || more.ask) steps.push({ who, at, words: cut(words, who === 'you' ? 400 : 320), ...more, in: y.id }); };
  for (const y of L.slice(from, k + 1)) {
    const said = y === x ? y.said.slice(0, n) : y.said, e = ending(said); if (y !== x && !mine(y) && !e.ask) continue; // messages between that asked nothing
    if (mine(y)) add('you', y, y.asked, y.at); else add(y.other === 'unknown' ? 'unknown' : y.step ? 'step' : 'other', y, '-', y.at);
    if (e.text && (y !== x || from === k || e.ask || e.text.length > 80)) add('agent', y, clean(e.text).replace(e.ask, '').trim(), y.times[e.n] || y.at, e.ask && { ask: cut(e.ask, 320) });
    if (y === x) for (const a of picked) { add('agent', y, '', a.asked, { ask: cut(a.q, 320) }); add('you', y, a.a, a.at, { chose: true }); }
  }
  const last = !mine(x) && !x.step && !picked.length && L.slice(0, k).findLast(mine); if (last) steps.unshift({ who: 'you', at: last.at, words: cut(last.asked, 400), in: last.id, aside: true });
  return { steps, more, how: picked.length || mine(x) && from < k ? 'asked' : mine(x) ? 'told' : x.step ? 'step' : x.other === true ? 'self' : 'unknown', answer: cut(flat(picked.at(-1)?.a || x.asked), 160), asked: cut(steps.findLast(y => y.ask)?.ask || '', 200), step: x.step || '' };
}

const NUM = String.raw`#?\d+`, PR = new RegExp(String.raw`https://github\.com/[\w.-]+/[\w.-]+/(?:pull|issues)/\d+|\b(?:pull requests?|PRs?)\s+${NUM}(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+)${NUM}\b)*|(?<![\w/&])#\d+\b`, 'gi');
/** What a sentence says about other work right before or after naming it. Only these words count, and the page shows them. */
function relation(text, i, end) {
  const from = Math.max(0, i - 70), before = text.slice(from, i).split(/[.;:]\s|\n/).at(-1), after = text.slice(end, end + 50).split(/[.;,\n]/)[0];
  const near = before.split(',').at(-1), skip = before.length - near.length, W = [['first', /\b(?:after|once|depends? on|blocked by|waits? for|builds? on|on top of)\b/gi], ['replaces', /\b(?:replaces?|supersedes?|instead of)\b/gi], ['later', /\b(?:before|followed by|unblocks)\b/gi]].map(([rel, re]) => [rel, [...near.matchAll(re)].at(-1)?.index ?? -1]).sort((a, b) => b[1] - a[1])[0];
  const rel = W[1] >= 0 ? W[0] : /^\W*(?:\w+\W+){0,3}(?:first|before this)\b/i.test(after) ? 'first' : ''; return rel && { rel, says: flat((W[1] >= 0 ? before.slice(skip + W[1]) : '') + text.slice(i, end) + after) };
}

export function makeLineage(cfg, { sources, drive, guides, chief, past }) {
  const missed = new Map(), git = (p, ...a) => out('git', ['-C', p.dir, ...a]);
  const sentence = s => cut(flat(s), 160);
  function item(id) {
    const { runs, goals } = drive.all(), r = runs.find(x => x.id === id), d = !r && goals.find(x => x.id === id && x.goal), g = !r && !d && guides().get(id);
    if (r) return { kind: 'task', r, p: r.p, by: r.origin?.by || r.by, at: r.origin?.at || r.at, first: r.origin?.id || r.id, o: r.origin || {}, text: `${r.title}\n${r.task || ''}`, keep: o => drive.tie(id, o) };
    if (d) return { kind: 'goal', d, p: d.id.split('#')[0], by: d.goalBy || 'You', at: d.origin?.at || 0, first: id, o: d.origin || {}, text: d.goal, keep: o => drive.tie(id, o) };
    return g?.from ? { kind: 'checklist', g, p: g.p, by: g.name, at: g.at, first: id, o: { chat: g.chat, name: g.name, ...g.origin, why: g.why, after: g.after }, text: [g.title, g.why, ...g.steps.filter(s => !s.private).flatMap(s => [s.title, ...(Array.isArray(s.blocks) ? s.blocks : []).map(b => b.text || '')])].join('\n'), keep: o => { g.origin = { ...g.origin, ...o }; guides().save(); } } : null;
  }
  /** The one call that made it: in the chat it was recorded with, or else in any chat on this computer that was open then. */
  async function find(it) {
    const k = it.first + it.at; if (Date.now() - missed.get(k) < (Date.now() - it.at < 600_000 ? 60_000 : 36e5)) return null;
    let F = []; try { F = fs.readdirSync(cfg.chats).flatMap(d => { try { return fs.readdirSync(path.join(cfg.chats, d)).filter(f => f.endsWith('.jsonl')).map(f => path.join(cfg.chats, d, f)); } catch { return []; } }); } catch { /* none kept */ }
    const idOf = f => path.basename(f, '.jsonl'), look = async f => { try { return fs.statSync(f).mtimeMs < it.at ? [] : (await callsFor(f, it.first, it.at)).map(x => ({ ...x, chat: idOf(f) })); } catch (e) { console.error(`Could not look in a chat: ${e.message}`); return []; } };
    let hits = []; for (const f of F.filter(f => idOf(f) === it.o.chat)) hits.push(...await look(f));
    if (!hits.length) for (const f of F.filter(f => idOf(f) !== it.o.chat)) hits.push(...await look(f));
    if (hits.some(x => x.made)) hits = hits.filter(x => x.made); if (new Set(hits.map(x => x.call)).size === 1 || hits.length && new Set(hits.map(x => x.chat)).size === 1) return hits[0]; // a copied chat holds the same call
    missed.set(k, Date.now()); return null;
  }

  /** Decisions, commits, pull requests, files, use cases and other work that it names and that really exist. */
  async function links(it, p) {
    const { runs } = drive.all(), L = [], text = it.text + (it.o.why ? '\n' + it.o.why : ''), put = (key, x, i = -1, end = 0, from = text) => { const r = i >= 0 && ['pr', 'run', 'case'].includes(x.kind) && relation(from, i, end) || {}, old = L.find(y => y.key === key); if (!old) L.push({ key, rel: '', ...x, ...r }); else if (!old.rel && r.rel) Object.assign(old, r); };
    const runLink = r => ({ kind: 'run', name: hide(r.title), item: 'run:' + r.id }), prLink = n => { const x = p.prs.find(y => y.n === n), state = p.prStates?.[n]; return { kind: 'pr', name: hide(x?.title || `Number ${n} on GitHub`), note: state ? `Pull request ${n}` : '', state: state ? state[0] + state.slice(1).toLowerCase() : '', ...(x ? { item: `pr:${p.id}|${n}` } : { url: p.repo ? `https://github.com/${p.repo}/issues/${n}` : '' }) }; };
    const known = id => runs.find(r => r.p === p.id && r !== it.r && [r.id, r.origin?.id].includes(id)), scan = (from, sure = '') => {
      const rel = sure && { rel: sure, says: '' }, add = (key, x, m) => sure ? L.some(y => y.key === key) ? Object.assign(L.find(y => y.key === key), rel) : L.push({ key, ...x, ...rel }) : put(key, x, m.index, m.index + m[0].length, from);
      for (const m of from.matchAll(PR)) { const url = /^https/.test(m[0]), other = url && !m[0].toLowerCase().startsWith(`https://github.com/${p.repo}/`.toLowerCase()); if (other) { add(m[0], { kind: 'pr', name: m[0].split('/').slice(3, 5).join('/') + ' ' + m[0].split('/').at(-1), url: m[0] }, m); continue; } for (const n of (url ? m[0].split('/').at(-1) : m[0]).match(/\d+/g)) if (m[0][0] !== '#' || p.prStates?.[n]) add('pr' + +n, prLink(+n), m); }
      for (const m of from.matchAll(/(?<![\w-])[0-9a-f]{10}(?![\w-])/g)) { const r = known(m[0]); if (r) add('run' + r.id, runLink(r), m); }
      for (const c of p.useCases) { const m = new RegExp(`(?<![\\w-])${esc(c.id)}(?![\\w-])`).exec(from); if (m) add('case' + c.id, { kind: 'case', name: c.title, note: `Use case ${c.id}`, item: `case:${p.id}|${c.id}` }, m); }
      if (sure) for (const m of from.matchAll(/(?<![\w#/-])\d{1,6}(?![\w-])/g)) if (p.prStates?.[m[0]]) add('pr' + +m[0], prLink(+m[0]), m);
    };
    scan(text); if (it.o.after) { const n = L.filter(x => x.rel === 'first').length; scan(it.o.after, 'first'); if (L.filter(x => x.rel === 'first').length === n && !L.some(x => x.rel === 'first')) L.push({ key: 'after', rel: 'first', kind: 'words', name: hide(it.o.after) }); }
    if (it.r) for (const r of runs.filter(x => x !== it.r && x.p === p.id && [it.r.id, it.r.origin?.id].some(id => id && x.origin?.after?.includes(id)))) put('run' + r.id, { ...runLink(r), rel: 'later' });
    const step = it.r?.step?.split(':')[0], c = step && p.useCases.find(x => x.id === step); if (c) put('case' + c.id, { kind: 'case', name: c.title, note: `Use case ${c.id}`, item: `case:${p.id}|${c.id}` });
    (p.choices || []).forEach((c, i) => { const code = /^\W*((?:D|DR|DEC|ADR)-\d+)\b/i.exec(c.title)?.[1]; if (code && new RegExp(`(?<![\\w-])${code}(?![\\w-])`, 'i').test(text)) put('choice' + i, { kind: 'decision', name: hide(c.title), note: 'Decision', item: `choice:${p.id}|${i}` }); });
    const hashes = [...new Set(text.match(/(?<![\w-])(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,40}(?![\w-])/g))].filter(h => !runs.some(r => [r.id, r.origin?.id].includes(h))).slice(0, 6), names = [...new Set(text.match(/(?<![\w/.-])[\w@][\w@./-]*\.[a-z]\w{0,9}\b/gi))].slice(0, 60);
    for (const h of hashes) { const [full, at, ...s] = (await git(p, 'log', '-1', '--format=%H%x09%ct%x09%s', h, '--')).trim().split('\t'); if (full) put('commit' + full, { kind: 'commit', name: hide(s.join(' ')), note: 'Commit', at: at * 1000, url: p.repo && await git(p, 'branch', '-r', '--contains', full) ? `https://github.com/${p.repo}/commit/${full}` : '' }); }
    if (names.length) { const files = (await git(p, 'ls-files')).split('\n'); for (const f of names) { const own = files.includes(f) ? [f] : f.includes('/') ? files.filter(x => p.sub && `${p.sub}/${x}` === f) : files.filter(x => path.basename(x) === f); if (own.length === 1) put('file' + own[0], { kind: 'file', name: own[0], note: 'File', url: p.repo ? `https://github.com/${p.repo}/blob/HEAD/${[p.sub, own[0]].filter(Boolean).join('/').split('/').map(encodeURIComponent).join('/')}` : '' }); } }
    return L.map(({ key, ...x }) => ({ ...x, ...(x.says && { says: hide(x.says) }) })).slice(0, 24);
  }

  /** What happened after it was made, with the times on record. GitHub is asked for a pull request's times, but not waited for. */
  async function since(it, p) {
    const { r, g } = it, L = [], add = (words, at = 0, more = {}) => L.push({ who: 'event', at, words, ...more });
    if (g) { for (const s of g.steps.filter(s => s.answered)) add(`You answered "${hide(s.title)}"`, s.answered); if (g.steps.every(s => s.done)) add('Every step is done'); }
    if (!r) return L; const open = p?.prs.find(x => x.n === r.pr), url = r.pr && p?.repo ? `https://github.com/${p.repo}/pull/${r.pr}` : '';
    if (r.origin?.press) add(r.origin.press === 'Start' ? 'You pressed Start, and an agent began' : 'You pressed Try again, and an agent began', r.at);
    const x = url && !open ? await Promise.race([past.gh(`repos/${p.repo}/pulls/${r.pr}`), new Promise(ok => setTimeout(ok, 600).unref())]) : null, t = s => Date.parse(s) || 0;
    if (r.pr) add(`Pull request ${r.pr} was opened`, open?.at || t(x?.created_at), open ? { item: `pr:${p.id}|${r.pr}` } : { url });
    if (r.state === 'merged') add('It was merged', t(x?.merged_at), { url }); else if (r.state === 'closed') add(r.pr ? 'The pull request was closed without merging' : 'It was dropped', t(x?.closed_at)); else if (r.state === 'failed') add('It stopped before it finished');
    return L;
  }

  /** Everything the page and the tools show about why one item exists. Null when there is no such item, or it has no such story. */
  async function look(id) {
    const s = await sources.state(), it = item(id); if (!it) return null; const p = s.products.find(x => x.id === it.p), o = it.o, r = it.r, press = o.press === 'Start' ? ' You then pressed Start.' : r?.state === 'proposed' ? ' It waits for you to press Start.' : '';
    const made = { who: 'event', at: it.at, words: it.kind === 'goal' ? 'This goal was set' : r?.linked !== undefined ? 'This work was listed here. It had already started somewhere else' : `This ${it.kind} was created${r && r.state !== 'proposed' && !o.press ? ' and started' : ''}` };
    const done = async (how, more = {}) => ({ kind: it.kind, why: hide(o.why || ''), how: how + press, known: true, ...more, trail: [...more.trail || [], made, ...await since(it, p)], links: p ? await links(it, p) : [] });
    const m = o.msg ? chief().asked(o.msg) : r && !o.chat && chief().behind(r.url);
    if (m) return done(`You told the chief of staff “${hide(sentence(m.ask))}”, and pressed Send on the ${it.kind} it wrote.`, { trail: [{ who: 'you', at: m.at, words: hide(cut(m.ask, 400)), item: 'thread:c:' + m.t }, ...(m.text ? [{ who: 'agent', at: m.at, words: hide(cut(clean(m.text), 320)), item: 'thread:c:' + m.t }] : [])] });
    if (it.by === 'You' && !o.chat) return done(it.kind === 'goal' ? 'You set this goal yourself, in this app.' : 'You started it yourself, with a button in this app.'); if (it.by === 'Keep going') return done('Keep going started it as the next step. You turned Keep going on for this project.');
    const none = async how => ({ ...await done(how), known: false }); let c = o.call ? { chat: o.chat, call: o.call, goal: o.goal } : await find(it);
    if (c && !o.call) it.keep({ chat: c.chat, call: c.call, ...(c.chat !== o.chat && { name: '' }), ...(!it.at && { at: c.at, early: String(c.goal ?? '').trim().slice(0, 1000) !== it.d.goal }) });
    const loose = !c && !!o.chat; if (loose) c = { chat: o.chat }; if (!c) return none('Where this came from is not known.');
    const chat = await past.chatAt(c.chat), name = chat?.name || ''; if (!chat?.file) return none(`Where this came from is not known. The chat ${name ? `"${hide(name)}" ` : ''}is no longer on this computer.`);
    const L = await past.read(chat.file).job, k = c.call ? L.findIndex(x => x.calls.has(c.call)) : L.findLastIndex(x => x.at <= it.at); if (k < 0) return none('Where this came from is not known.');
    const at = L[k].calls.get(c.call) || { n: L[k].times.filter(t => t <= it.at).length, at: it.at }, T = trail(L, k, at.n, at.at), now = item(id), link = x => ({ ...x, ...(x.in && { item: `past:${c.chat}|${x.in}` }) }); made.at ||= at.at; made.item = L[k].id && `past:${c.chat}|${L[k].id}`;
    const st = T.step && guides().all().flatMap(g => g.steps).find(x => x.id === T.step), told = st?.result?.map(a => `${a.question}: ${Array.isArray(a.answer) ? a.answer.filter(x => x.done).map(x => x.text).join(', ') || 'nothing ticked' : a.answer}`).join('; ');
    const how = { asked: `The agent asked you: “${T.asked}” You answered: “${T.answer}”.`, told: `The agent made this while working on your message “${T.answer}”. The chat shows no question to you about it first.`, self: 'The agent proposed this itself. It was working on a message from a program or another agent, not from you.', step: `The agent made this after you answered a step it gave you${told ? `: “${hide(sentence(told))}”` : ''}.`, unknown: 'Whether you asked for this is not known. The chat does not say who wrote the message before it.' }[T.how];
    return done(how, { asked: T.how, chat: { id: c.chat, name }, more: T.more, loose, early: !!now?.o.early, trail: T.steps.map(x => link(x.who === 'step' ? { ...x, words: hide(cut(told || '', 400)) } : ['other', 'unknown'].includes(x.who) ? { ...x, words: '' } : x)) });
  }
  return {
    look,
    /** The chats that items here came from. They can be opened after they close, like those the app lists. */
    chat(id) { const { runs, goals } = drive.all(), x = [...runs, ...goals].find(y => y.origin?.chat === id) || guides().all().find(g => g.from && [g.chat, g.origin?.chat].includes(id)); return x && { chatName: x.origin?.name || (x.from && x.name) || 'A closed chat', p: x.p || x.id.split('#')[0], at: x.origin?.at || x.at }; },
    /** The same for an assistant. A lead may read only what is in its own session. */
    async tell(id, lead = '') {
      const it = item(id), ok = it && (!lead || it.r?.sid === lead || it.d?.id === lead || it.g?.from === 'lead:' + lead), x = ok && await look(id); if (!x) throw new Error('There is no such task, project or checklist.');
      return JSON.stringify(x, (k, v) => k === 'at' ? v ? new Date(v).toISOString() : undefined : k === 'in' ? undefined : v);
    },
  };
}
