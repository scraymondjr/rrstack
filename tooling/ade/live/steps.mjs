// What one agent did, as a few plain entries, and what it worked from. Read from the record Claude Code keeps of its chat, and from git in its copy.
// Everything here is counted, never guessed and never asked of a model. Other agents keep no such record, and the page says so.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { added, doing, slug } from './agents.mjs';
import { yours } from './decisions.mjs';
import { decidedIn } from './notes.mjs';
import { bare, hide, textOf, whose } from './past.mjs';

const MINUTE = 60_000, PAUSE = 30 * MINUTE, MOST = 12, CHUNK = 8_000_000; // the longest gap counted as work, the entries shown, and how much is read at a time
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; }, last = f => f.split('/').filter(Boolean).at(-1) || f, many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const SCRATCH = /^(\/private)?\/(tmp|dev|var\/folders|proc)\//, DOC = /\.(mdx?|txt|pdf|html?|docx?|rtf|excalidraw|csv|png|jpe?g|webp|svg)$|(^|\/)(README|LICENSE|CHANGELOG)$/i, RULES = /(^|\/)((AGENTS|CLAUDE|GEMINI|REVIEW|CONTRIBUTING|GOVERNANCE)(\.local)?\.md|\.(claude|cursor)\/rules\/[^/]+)$/, CHAT = /\/\.claude\/projects\/[^/]+\/([0-9a-f-]{36})(\.jsonl|\/)/;

// ---------- a shell command: which files it reads and changes, and what it checks. Only what its words say plainly.
const READS = /^(cat|head|tail|less|more|bat|nl|wc|sed|awk|grep|egrep|rg|jq|diff|sort|uniq|strings)$/, PATTERN = /^(sed|awk|grep|egrep|rg|jq)$/, GREPS = /^(grep|egrep|rg)$/;
const TESTS = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? test\b|node (?:\S+ )*--test\b|(?:python3? -m )?(?:pytest|unittest)\b|(?:npx |bunx )?(?:vitest|jest|mocha|ava|playwright test)\b|(?:go|cargo|mix|swift|dotnet|deno) test\b|(?:make|just) (?:test|check)\b|rspec\b|xcodebuild .*\btest\b)/, CHECKS = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:lint|build|check|type-?check|validate)\b|(?:npx |bunx )?(?:tsc|eslint|prettier|biome|ruff|mypy|pyright|shellcheck)\b|(?:cargo|go) (?:build|vet|clippy|check)\b|node --check\b|(?:python3? )?(?:\S*\/)?(?:validate|check-\w+|lint|type-?check)(?:\.\w+)?(?: |$))/;
const PIECE = /(\r?\n|;|&&|\|\|?|&(?!>)|[()])|(&>>?|\d*>>?(?:&\d*-?)?|<)|((?:"(?:\\[^]|[^"\\])*"|'[^']*'|\\[^]|[^\s"';&|()<>\\])+)/g;
export function command(cmd, cwd) {
  const got = { read: [], wrote: [], unsure: false, check: '', ship: '' }, text = String(cmd || '').slice(0, 20_000).replace(/(?<!<)<<-?\s*\\?(['"]?)(\w+)\1([^\n]*)\n(?:[^]*?\n)?\s*\2(?=\s|$)/g, ' $3 ').replace(/(?<!<)<<-?\s*\\?['"]?\w[^]*$/, ''); // what follows << is text, not commands
  const scratch = f => SCRATCH.test(f) && !(cwd && f.startsWith(cwd + '/')); let dir = cwd || '', words = [], piped = false, into = '';
  const file = w => { if (!w || /[$`*?{}[\]]|^-/.test(w) || !/^[~.\w@/+-][^\n]*$/.test(w) || /^\d+$/.test(w)) return ''; const f = w.replace(/^~(?=\/)/, os.homedir()); return path.isAbsolute(f) ? path.normalize(f) : dir ? path.resolve(dir, f) : ''; }, named = w => /\.\w{1,12}$|(^|\/)(README|LICENSE|Makefile|Dockerfile|CHANGELOG)$/.test(w);
  const end = sep => {
    while (words.length && (/^\w+=/.test(words[0]) || /^(sudo|time|env|then|do|else|if|while|!)$/.test(words[0]))) words.shift(); if (words[0] === 'timeout') words.splice(0, 2);
    const head = last(words[0] || ''), line = [head, ...words.slice(1)].join(' '), args = words.slice(1), plain = args.filter(w => !w.startsWith('-')), put = f => { if (f && !scratch(f)) got.wrote.push(f); };
    if (head === 'cd') dir = !args[0] ? os.homedir() : file(args[0]);
    else if (head === 'tee') plain.map(file).forEach(put);
    else if (head === 'cp' || head === 'mv') { if (named(plain.at(-1) || '')) put(file(plain.at(-1))); }
    else if (head === 'sed' && args.some(a => /^(-i|--in-place)/.test(a))) plain.slice(1).filter(named).map(file).forEach(put);
    else if (READS.test(head)) {
      const script = args.some(a => /^-\w*[ef]$/.test(a)), F = args.filter((a, n) => !/^(-.*|\d+)$/.test(a) && !/^-\w*[ef]$/.test(args[n - 1] || '')).slice(PATTERN.test(head) && !script ? 1 : 0), ok = F.filter(a => named(a) || /\//.test(a) && !GREPS.test(head) && !a.endsWith('/')).map(file).filter(Boolean);
      got.read.push(...ok.filter(f => !scratch(f))); if (ok.length < F.length || !F.length && !piped) got.unsure = true;
    } else if (TESTS.test(line)) got.check = 'tests'; else if (CHECKS.test(line)) got.check ||= 'checks';
    else if (/^gh pr create\b/.test(line)) got.ship = 'pr'; else if (/^git (?:-[cC] \S+ )*push\b/.test(line)) got.ship ||= 'push'; else if (/^git (?:-[cC] \S+ )*commit\b/.test(line)) got.ship ||= 'commit';
    else if (head === 'xargs') got.unsure = true;
    words = []; piped = sep === '|';
  };
  for (const [, sep, to, w] of text.matchAll(PIECE)) {
    if (sep) { end(sep); into = ''; } else if (to) into = /&/.test(to) && !to.startsWith('&') ? '' : to;
    else { const clean = w.replace(/\\\n/g, '').replace(/"((?:\\[^]|[^"\\])*)"|'([^']*)'|\\([^])/g, (_, a, b, c) => a ?? b ?? c ?? ''); if (into) { const f = into === '<' ? '' : file(clean); if (f && !scratch(f)) got.wrote.push(f); into = ''; } else if (clean) words.push(clean); }
  }
  end(''); return got;
}
/** How many checks failed, as the output says, or null when it does not say. */
export const failsIn = s => { const m = /^(?:#|ℹ) fail (\d+)/m.exec(s) || /\b(\d+) (?:failed|failing)\b/i.exec(s) || /\bFound (\d+) errors?\b/.exec(s); return m ? +m[1] : null; };

// ---------- the record, one line at a time
const blank = () => ({ at: 0, rest: Buffer.alloc(0), segs: [], wait: new Map(), made: new Set(), changed: new Set(), rules: new Map(), docs: new Map(), code: new Map(), web: new Map(), chats: new Map(), said: [], picked: [], signs: false, spent: {}, stage: 'Understand', time: 0, idle: true, fresh: true, now: '', pending: false, pr: 0, count: 0 });
/** One more piece of work, in the same entry as the last where it belongs to it. A fix after a failed check stays with that check. */
function segment(r, g, t) {
  const s = r.segs.at(-1), same = s && !r.fresh && (s.g === g || g === 'look' || g === 'help' && s.g !== 'ship' || s.g === 'check' && g === 'write' && s.checks.at(-1)?.ok === false); r.fresh = false;
  if (same) { s.to = t; s.n++; return s; } const x = { g, from: t, to: t, n: 1, read: new Set(), changed: new Set(), made: new Set(), web: new Set(), checks: [], helpers: [], other: 0, unsure: 0, failed: 0, commits: 0, pushed: false, pr: 0 }; r.segs.push(x); return x;
}
function call(r, c, cwd, t) {
  const i = c.input || {}, name = String(c.name || ''), own = name.replace(/^mcp__.*__/, ''), to = f => f ? path.resolve(cwd || '/', String(f)) : ''; r.now = doing(name, i); r.pending = true;
  if (own === 'note_choice' || /^(Todo\w*|Task(Create|Update|List|Get|Stop|Output)|ToolSearch|SendMessage|BashOutput|KillShell|ScheduleWakeup|ExitPlanMode|EnterPlanMode)$/.test(name)) return; r.count++;
  const w = { read: [], wrote: [] }, put = (g, more = {}) => { if (g === 'write') r.stage = 'Write'; if (g === 'check') r.stage = 'Check'; Object.assign(w, more, { s: segment(r, g, t) }); r.wait.set(c.id, w); return w.s; };
  if (name === 'Bash') {
    const x = command(i.command, cwd); if (!i.description) r.now = x.check ? `Running the ${x.check}` : x.wrote.length ? `Changing ${last(x.wrote[0])}` : x.read.length ? `Reading ${last(x.read[0])}` : 'Running a command';
    const s = put(x.check ? 'check' : x.ship ? 'ship' : x.wrote.length ? 'write' : 'look', { read: x.read, wrote: x.wrote, ship: x.ship }); if (x.ship === 'pr') r.stage = 'Pull request';
    if (x.check) s.checks.push(w.check = { of: x.check, ok: null, n: null }); else if (!x.ship && !x.read.length && !x.wrote.length) s.other++; else if (x.unsure) s.unsure++;
  } else if (/^(Read|NotebookRead)$/.test(name)) put('look', { read: [to(i.file_path || i.notebook_path)] });
  else if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(name)) put('write', { wrote: [to(i.file_path || i.notebook_path)] });
  else if (name === 'WebFetch' || name === 'WebSearch') { const u = cut(name === 'WebFetch' ? i.url : `Searched: ${i.query || ''}`, 300); put('look').web.add(u); r.web.set(u, t); }
  else if (name === 'Agent' || name === 'Task') put('help').helpers.push(cut(i.description, 80) || 'A helper');
  else if (name === 'Skill') { put('look'); r.rules.set(`The ${cut(i.skill, 60)} skill`, t); }
  else if (own === 'read_chat') { put('look').other++; r.chats.set(cut(i.chat, 60), t); }
  else if (/create_pull_request$/.test(own)) { put('ship', { ship: 'pr' }); r.stage = 'Pull request'; }
  else put('look').other++;
}
function result(r, c, j, t) {
  const w = r.wait.get(c.tool_use_id); r.wait.delete(c.tool_use_id); if (!w) return; const { s } = w, out = textOf(c.content), bad = !!c.is_error; s.to = t;
  if (w.check) { const n = failsIn(out); w.check.n = n; w.check.ok = /running in (the )?background/i.test(out) ? null : n !== null ? n === 0 : !bad; } else if (bad) s.failed++;
  for (const f of bad && !w.check ? [] : w.read) { const at = CHAT.exec(f)?.[1]; if (at) r.chats.set(at, t); else { (RULES.test(f) ? r.rules : DOC.test(f) ? r.docs : r.code).set(f, t); s.read.add(f); } }
  for (const f of bad && !w.check ? [] : w.wrote) { s.changed.add(f); r.changed.add(f); if (j.toolUseResult?.type === 'create') { s.made.add(f); r.made.add(f); } }
  if (w.ship && !bad) { if (w.ship === 'commit') s.commits++; if (w.ship === 'push') s.pushed = true; if (w.ship === 'pr') { const P = [...new Set([...out.matchAll(/\/pull\/(\d+)/g)].map(m => +m[1]))]; if (P.length === 1) s.pr = r.pr = P[0]; } }
  const A = j.toolUseResult?.answers; if (A && typeof A === 'object') for (const [k, v] of Object.entries(A)) r.picked.push({ at: t, asked: cut(hide(k), 200), text: cut(hide(String(v)), 200) });
}
export function line(r, l) {
  let j; try { j = JSON.parse(l); } catch { return; } if (!j || j.isSidechain || j.isCompactSummary) return; const t = Date.parse(j.timestamp), c = j.message?.content, queued = j.attachment?.type === 'queued_command'; if (!t) return;
  for (const f of j.attachment?.type === 'instructions' ? j.attachment.files || [] : j.attachment?.type === 'nested_memory' ? [j.attachment] : []) if (f?.path) r.rules.set(String(f.path), t);
  if (j.type !== 'assistant' && j.type !== 'user' && !queued) return;
  if (!r.idle && t > r.time) r.spent[r.stage] = (r.spent[r.stage] || 0) + Math.min(t - r.time, PAUSE); r.time = Math.max(r.time, t);
  if (j.type === 'assistant') {
    const T = Array.isArray(c) ? c.filter(x => x?.type === 'tool_use') : []; for (const x of T) if (!r.wait.has(x.id)) call(r, x, j.cwd, t); if (!T.length) r.pending = false; r.idle = !T.length && !!j.message.stop_reason && j.message.stop_reason !== 'tool_use'; return;
  }
  const R = !queued && Array.isArray(c) ? c.filter(x => x?.type === 'tool_result') : []; for (const x of R) result(r, x, j, t); if (R.length) { r.pending = r.wait.size > 0; r.idle = false; }
  const words = bare(textOf(queued ? j.attachment.prompt : c)); if (words.startsWith('[Request interrupted')) { r.idle = true; r.pending = false; } if (R.length || j.isMeta || j.attachment?.isMeta) return;
  const w = whose(j, words), signed = !!(j.origin || j.attachment?.origin); r.signs ||= signed; if (!w) return; if (!queued) r.idle = false; r.fresh = true; if (w.owner && !w.owner.startsWith('/')) r.said = [...r.said, { at: t, signed, text: cut(hide(w.owner), 400) }].slice(-12);
}

// ---------- few entries out of many
function join(a, b) { const all = k => new Set([...a[k], ...b[k]]), g = a.g === b.g ? a.g : [a, b].find(x => x.g === 'write')?.g || [a, b].find(x => x.g === 'check')?.g || b.g; return { g, from: a.from, to: b.to, n: a.n + b.n, read: all('read'), changed: all('changed'), made: all('made'), web: all('web'), checks: [...a.checks, ...b.checks], helpers: [...a.helpers, ...b.helpers], other: a.other + b.other, unsure: a.unsure + b.unsure, failed: a.failed + b.failed, commits: a.commits + b.commits, pushed: a.pushed || b.pushed, pr: b.pr || a.pr }; }
/** Joins neighbours, the smallest first and like with like, until few enough are left. */
export function fold(segs, most = MOST) {
  const L = [...segs]; while (L.length > most) { let at = 1, least = Infinity; for (let i = 1; i < L.length; i++) { const w = (L[i - 1].n + L[i].n) * (L[i - 1].g === L[i].g ? 1 : 2) + (L[i - 1].pr || L[i].pr ? 1000 : 0); if (w < least) { least = w; at = i; } } L.splice(at - 1, 2, join(L[at - 1], L[at])); } return L;
}
const checked = (C, later) => ['tests', 'checks'].flatMap(of => {
  const L = C.filter(c => c.of === of), F = L.filter(c => c.ok === false), n = Math.max(0, ...F.map(c => c.n || 0)), end = L.findLast(c => c.ok !== null)?.ok, failed = n ? `${n} failed` : F.length > 1 ? `failed ${F.length} times` : 'failed'; if (!L.length) return [];
  return [{ text: `Ran the ${of}${end === undefined ? ', result not seen' : `: ${!F.length ? 'passed' : end ? `${failed}, then passed` : later(of) ? `${failed}, fixed later` : failed}`}`, bad: end === false && !later(of) }];
});
export function entriesOf(segs, most) {
  const L = fold(segs, most); return L.map((s, i) => {
    const docs = [...s.read].every(f => DOC.test(f)), later = of => L.slice(i + 1).some(x => x.checks.findLast(c => c.of === of && c.ok !== null)?.ok), C = checked(s.checks, later), fixed = s.g === 'check' && s.changed.size;
    const all = [!fixed && s.changed.size && `Changed ${many(s.changed.size, 'file')}${s.made.size ? `, ${s.made.size} new` : ''}`, ...C.map(c => c.text), fixed && `Changed ${many(s.changed.size, 'file')} on the way`, s.pr && `Opened pull request ${s.pr}`, s.helpers.length && `Used ${many(s.helpers.length, 'helper')}: ${cut(s.helpers.join(', '), 120)}`, (s.read.size || s.unsure) && (s.read.size ? `Read ${s.unsure ? 'at least ' : ''}${many(s.read.size, docs ? 'document' : 'file')}` : `Searched or read files ${s.unsure === 1 ? 'once' : s.unsure + ' times'}`), s.web.size && `Looked on the web ${s.web.size === 1 ? 'once' : s.web.size + ' times'}`, s.commits && `Saved its work ${s.commits === 1 ? 'once' : s.commits + ' times'}`, s.pushed && 'Sent it to GitHub', s.other && `Ran ${many(s.other, 'other command')}`].filter(Boolean);
    return { from: s.from, to: s.to, title: all[0] || 'Got ready', sub: all.slice(1).join('. '), quiet: s.failed ? `${many(s.failed, 'step')} did not work, and it went on` : '', bad: C.some(c => c.bad) };
  });
}

// ---------- one piece of agent work, or one open chat
const git = (dir, ...a) => new Promise((ok, no) => execFile('git', ['-C', dir, '-c', 'core.quotePath=false', ...a], { timeout: 20_000, maxBuffer: 16e6 }, (e, out) => e ? no(e) : ok(String(out).split('\n').filter(Boolean))));
export function makeSteps(cfg, { sources, drive, notes }) {
  const R = new Map(); // the records last looked at, newest last
  function read(file) {
    const size = fs.statSync(file, { throwIfNoEntry: false })?.size; if (size === undefined) return null; let r = R.get(file); R.delete(file); if (!r || size < r.at) r = blank(); R.set(file, r); for (const f of [...R.keys()].slice(0, -4)) R.delete(f);
    while (r.at < size) { const was = r.at; for (const l of added(file, r, Math.min(size, r.at + CHUNK))) if (l) line(r, l); if (r.at === was) break; } return r;
  }
  /** An agent's own chat: the open one in its copy, or else the largest record of that folder. */
  const recordOf = (dir, chat) => { if (chat) return path.join(cfg.chats, slug(chat.dir), chat.id + '.jsonl'); const at = path.join(cfg.chats, slug(dir)); let L = []; try { L = fs.readdirSync(at).filter(f => f.endsWith('.jsonl')).map(f => path.join(at, f)); } catch { return ''; } return L.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0] || ''; };
  const inside = (dir, top) => !!top && (dir === top || dir.startsWith(top + '/'));
  return {
    /** Where a chat's choices are kept: with the work it was started for, or else with the chat. */
    placeOf: (chat, runs) => { const r = runs.findLast(x => inside(chat.dir, x.copy)); return r ? 'run:' + r.id : 'chat:' + chat.id; },
    async look(item) {
      const s = await sources.state(), [kind, id] = item.split(/:(.*)/s), run = kind === 'run' ? drive.view(s.products).runs.find(x => x.id === id) : null, chat = kind === 'chat' ? s.chats.find(x => x.id === id) : run?.copy ? s.chats.find(x => inside(x.dir, run.copy)) : null; if (!run && !(kind === 'chat' && chat)) return null;
      const p = s.products.find(x => x.id === (run || chat).p), base = run ? run.copy || '' : chat.dir, known = !run || /^claude(\||$)/.test(run.agent || ''), file = known ? recordOf(run ? path.join(base || '/', p?.sub || '') : base, chat) : '', r = file ? read(file) : null;
      const name = f => (inside(f, base) ? path.relative(base, f) : inside(f, p?.dir) ? path.relative(p.dir, f) : f).replace(/^(\.claude\/worktrees|\.worktrees)\/[^/]+\//, ''), noted = notes.of(item), ends = noted.length ? [] : decidedIn(run?.summary);
      // what was changed: git knows for a copy of its own. A chat shares its folder with others, so there only its own record counts
      let files = null; if (run?.copy && fs.existsSync(run.copy)) try { const D = (await git(run.copy, 'diff', '--no-renames', '--name-status', run.base)).map(l => l.split('\t')), N = await git(run.copy, 'ls-files', '-o', '--exclude-standard'); files = { all: [...D.map(x => x[1]), ...N], made: D.filter(x => x[0] === 'A').length + N.length }; files.all = files.all.filter(f => f !== 'ADE-DONE.md'); files.made -= N.includes('ADE-DONE.md') + D.some(x => x[0] === 'A' && x[1] === 'ADE-DONE.md'); } catch { /* not known */ }
      if (!files && run?.files) { const n = +(/(\d+) files? changed/.exec(run.files)?.[1] || 0); files = { all: Array(n).fill(''), made: null }; } const mine = r && [...r.changed].filter(f => !run ? inside(f, base) : true); files ||= r && { all: mine.map(name), made: [...r.made].filter(f => mine.includes(f)).length };
      const pr = run?.pr || (!run && r?.pr) || 0, open = p?.prs.find(x => x.n === pr), merged = run ? run.state === 'merged' : p?.prStates?.[pr] === 'MERGED', stage = merged ? 'Merged' : run && (pr || ['ready', 'review'].includes(run.state)) || !run && open && chat.state !== 'Working' ? 'Pull request' : r ? r.stage : files?.all.length ? 'Write' : 'Understand';
      // what it works from, under plain names, with the page of the ADE that shows it where there is one
      const from = new Map(), add = (g, k, t, more = {}) => { if (!from.has(k)) from.set(k, { g, k, t: cut(t, 300), ...more }); return k; };
      const fileAt = (f, more) => { const n = name(f), pic = p?.pictures?.some(x => x.file === n); return add(RULES.test(f) ? 'rules' : DOC.test(f) ? 'docs' : 'code', n, last(n), { ...(n.includes('/') && { sub: inside(f, base) || inside(f, p?.dir) || !path.isAbsolute(n) ? path.dirname(n) : 'outside its folder' }), ...(pic && { item: `picture:${p.id}|${n}` }), ...more }); };
      const url = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x : null; } catch { return null; } }, web = (u, more) => { const x = url(u); return x ? add('web', u, x.hostname.replace(/^www\./, '') + (x.pathname === '/' ? '' : x.pathname), { url: x.href, ...more }) : add('web', u, u, more); }, chatAt = (c, more) => { const x = s.chats.find(y => y.id === c); return x ? add('chats', c, x.name, { item: 'chat:' + c, ...more }) : add('chats', c, 'A chat that is not open any more', more); };
      const ruled = (x, more) => add(yours(x) ? 'you' : 'decisions', x.item, x.say, { item: x.item, sub: x.id || 'Decision', ...more });
      if (run?.sid) { const own = drive.view(s.products).sessions.find(x => x.id === run.sid); if (own?.limits) add('you', 'limits', own.limits, { sub: 'Your limits for this project' }); }
      for (const x of r?.picked.slice(-6) || []) add('you', `picked ${x.at} ${x.asked}`, x.text, { sub: `Asked: ${x.asked}` });
      const told = (r?.said || []).filter(x => !r.signs || x.signed), task = run ? '' : told.at(-1)?.text || ''; for (const x of told.slice(run ? 0 : -6, run ? undefined : -1)) add(run ? 'told' : 'you', `said ${x.at}`, x.text, { at: x.at });
      for (const k of ['rules', 'docs', 'code']) for (const f of r?.[k].keys() || []) if (path.isAbsolute(f)) fileAt(f); else add('rules', f, f); for (const u of r?.web.keys() || []) web(u); for (const c of r?.chats.keys() || []) if (c !== chat?.id) chatAt(c);
      const rest = k => { // something the agent says a choice rests on
        const known = [...(p?.choices || []).map((c, i) => ({ item: `choice:${p.id}|${i}`, id: c.id || '', say: c.say || c.title, by: c.by || '' })), ...s.decisions.map(d => ({ item: 'decision:' + d.id, id: d.id, say: d.text, by: d.by }))].find(x => x.id && x.id.toLowerCase() === k.toLowerCase()); if (known) return ruled(known);
        if (url(k)) return web(k, { said: !!r && !r.web.has(k) }); if (s.chats.some(c => c.id === k)) return chatAt(k); if (/\s/.test(k) && !/\.\w+$/.test(k) || !/[./]/.test(k)) return add('other', k, k);
        const f = path.resolve(base || '/', k), n = name(f), at = [...from.values()].find(x => x.k === n || n.endsWith('/' + x.k) || x.k.endsWith('/' + n)); return at && ['rules', 'docs', 'code'].includes(at.g) ? at.k : fileAt(f, { said: !!r && !r.changed.has(f) });
      };
      const choices = noted.map(({ on, ...n }) => ({ ...n, on: [...new Set(on.map(rest))] })), cited = new Set(choices.flatMap(c => c.on)), G = ['you', 'decisions', 'told', 'rules', 'docs', 'web', 'chats', 'code', 'other'];
      const groups = G.map(g => { const L = [...from.values()].filter(x => x.g === g), most = g === 'code' ? 5 : 12, first = new Set([...L.filter(x => cited.has(x.k)), ...L.toReversed()].slice(0, most)); return { g, n: L.length, L: L.filter(x => first.has(x)).map(({ g, ...x }) => x) }; }).filter(g => g.n);
      const steps = r ? entriesOf(r.segs, Math.max(6, MOST - choices.length)) : []; if (run?.pr && open && !r?.pr) steps.push({ from: open.at, to: open.at, title: `Pull request ${run.pr} was opened`, sub: '', quiet: '', bad: false });
      return { record: !known ? 'none' : r ? 'yes' : 'missing', now: r && !r.idle ? r.pending ? r.now : 'Thinking' : '', stage, spent: r?.spent || {}, prAt: open?.at || 0, pr, merged, track: !!run || !!files?.all.length, files: files && { n: files.all.length, made: files.made }, steps, calls: r?.count || 0, choices, ends, task, groups };
    },
  };
}
