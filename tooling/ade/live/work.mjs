// What one piece of agent work, or one open chat, did: its steps in a few plain entries, the choices it noted, and what it worked from.
// Steps come from the record Claude Code keeps, read once and then only as it grows, and from git. No model is asked. What is not on record is said to be missing, never guessed.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { added, doing } from './agents.mjs';
import { listOf, norm, yours } from './decisions.mjs';
import { whose } from './past.mjs';

const MOST = 12, LIST = 12, PIECE = 4_000_000, DONE = 'ADE-DONE.md'; // entries on a timeline, lines in one group of sources, and how much of a record is read at a time
const cut = (s, n) => { const t = String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\s]+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, big = s => s && s[0].toUpperCase() + s.slice(1), base = f => f.split('/').filter(Boolean).at(-1) || '', uniq = L => [...new Set(L)];

// ---------- what a shell command read, changed or checked. Only names that stand whole in it count; anything else is counted as "more".
/** The simple commands in a line of shell, each as its words. Quoted text stays one word, and what a here-document holds is not a command. */
export function commands(text) {
  const s = String(text || '').slice(0, 20_000).replace(/\\\n/g, ' ').replace(/(?<!<)<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n(?:[^\n]*\n)*?[ \t]*\2(?=\n|$)/g, ' $3').replace(/(?<!<)<<(?!<)[^\n]*\n[^]*$/, ''), L = [[]]; let w = null, q = '';
  const end = () => { if (w !== null) L.at(-1).push(w); w = null; }, next = piped => { end(); if (L.at(-1).length) L.push([]); L.at(-1).piped = piped; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = ''; else w += c; }
    else if (c === '"' || c === "'") { q = c; w ??= ''; }
    else if (c === '\\') w = (w ?? '') + (s[++i] ?? '');
    else if (c === '\n' || c === ';' || c === ')' && !w?.includes('(')) next(false);
    else if (/\s/.test(c)) end();
    else if (c === '|') { const or = s[i + 1] === '|'; if (or) i++; next(!or); }
    else if (c === '&' && s[i + 1] !== '>') { if (s[i + 1] === '&') i++; next(false); }
    else if (c === '>' || c === '<') { if (/^\d$/.test(w || '')) w = null; end(); while (s[i + 1] === c) i++; if (s[i + 1] === '&') { i++; while (/[\d-]/.test(s[i + 1] || '')) i++; } else L.at(-1).push('\0' + c); }
    else if (c === '(' && w === null) next(false);
    else if (c === '#' && w === null) { while (i + 1 < s.length && s[i + 1] !== '\n') i++; }
    else w = (w ?? '') + c;
  }
  end(); return L.filter(x => x.length);
}
const NAME = /^[\w@+~\/ .-]*(?:\.[A-Za-z]\w{0,9}|(?:^|\/)(?:README|LICENSE|Makefile|Dockerfile|CODEOWNERS|\.\w+))$/, READS = new Set(['cat', 'head', 'tail', 'less', 'more', 'nl', 'bat', 'sed', 'awk', 'grep', 'egrep', 'rg', 'jq', 'diff']), FIRST = new Set(['sed', 'awk', 'grep', 'egrep', 'rg', 'jq']), LOOKS = new Set(['ls', 'find', 'fd', 'tree', 'wc', 'du', 'stat', 'file']);
const TAKES = { head: /^-[nc]$/, tail: /^-[nc]$/, grep: /^(-[ABCmef]|--(include|exclude|exclude-dir))$/, egrep: /^-[ABCmef]$/, rg: /^-[ABCmetTgf]$/, sed: /^-[ef]$/, awk: /^-[vFf]$/, jq: /^--(arg|argjson)$/ };
const TESTS = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:[\w-]+:)?(?:test|e2e)\b|npx (?:vitest|jest|mocha|playwright test)\b|(?:vitest|jest|mocha|pytest|ctest|rspec|phpunit)\b|(?:deno|bun|cargo|go|swift|dotnet|mix|gradle|\.\/gradlew|mvn|make|just) test\b|node (?:\S+ )*--test\b|(?:uv run |poetry run )?(?:python3? -m )?(?:pytest|unittest)\b)/;
const CHECKS = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:[\w-]+:)?(?:lint|check|typecheck|type-check|build|validate)\b|(?:npx )?(?:tsc|eslint|ruff|mypy|pyright|shellcheck|biome)\b|cargo (?:clippy|check|build)\b|go (?:vet|build)\b|make (?:lint|check|build)\b|(?:python3? |bash |sh )?(?:[\w.-]*\/)*(?:validate|lint|check-[\w-]+)(?:\.\w+)?(?: |$))/;
const PR = /^(?:gh pr create\b|gh api (?:\S+ )*\S*\/pulls (?:\S+ )*(?:-f|-F|--field|--raw-field|--input|POST)\b)/;
export function shell(text, cwd = '') {
  const o = { reads: [], writes: [], more: 0, check: '', ship: '', look: false }, L = commands(text); let at = cwd, real = 0;
  const put = (to, f) => { if (/^\/dev\//.test(f) || f === '-') return; if (NAME.test(f)) to.push(f.startsWith('~') ? path.join(os.homedir(), f.slice(1)) : path.resolve(at || '/', f)); else if (to === o.reads) o.more++; };
  for (const W of L) {
    for (let i; (i = W.findIndex(x => x[0] === '\0')) >= 0;) { const [r, f] = W.splice(i, 2); if (f) put(r === '\0>' ? o.writes : o.reads, f); }
    while (/^\w+=/.test(W[0]) || ['sudo', 'time', 'env', 'nohup', 'command', 'exec', 'do', 'then', 'else', 'if', 'while', '!', '{'].includes(W[0])) W.shift();
    if (W[0] === 'timeout') { W.shift(); while (/^(-|\d)/.test(W[0])) W.shift(); }
    if (!W.length) continue; const bin = base(W[0]), A = W.slice(1), line = W.join(' ');
    if (bin === 'cd') { at = A[0] && !/[$`*]/.test(A[0]) ? path.resolve(at || '/', A[0].replace(/^~/, os.homedir())) : ''; continue; } real++;
    if (TESTS.test(line)) o.check = 'tests'; else if (CHECKS.test(line)) o.check ||= 'checks';
    else if (PR.test(line)) o.ship = 'pr'; else if (/^git (?:-C \S+ )?push\b/.test(line)) o.ship ||= 'push'; else if (/^git (?:-C \S+ )?(?:-c \S+ )*commit\b/.test(line)) o.ship ||= 'commit';
    else if (LOOKS.has(bin) || /^git (?:-C \S+ )?(?:log|show|diff|status|grep|blame)\b/.test(line)) o.look = true;
    else if (bin === 'tee') A.filter(a => a[0] !== '-').forEach(f => put(o.writes, f));
    else if (READS.has(bin)) {
      let script = FIRST.has(bin); const F = [], inPlace = bin === 'sed' && A.some(a => /^(-\w*i|--in-place)/.test(a));
      for (let i = 0; i < A.length; i++) { const a = A[i]; if (!a) continue; if (a[0] === '-' && a.length > 1) { if (TAKES[bin]?.test(a)) { i++; if (/^-[ef]$/.test(a)) script = false; } } else if (script) script = false; else F.push(a); }
      const names = /grep|^rg$/.test(bin) ? F.filter(f => NAME.test(f) || ((o.look = true), false)) : F; names.forEach(f => put(inPlace ? o.writes : o.reads, f)); if (!F.length && !W.piped) o.look = true;
    }
  }
  return { ...o, alone: real === 1 && !/\|/.test(text) };
}

// ---------- the record, as one small event for each step
const QUIET = /^(TodoWrite|Task(Create|Update|List|Get|Output|Stop)|ToolSearch|EnterPlanMode|ExitPlanMode|mcp__.*__note_choice)$/;
function stepOf(name, i, cwd) {
  const e = { tool: name, reads: [], writes: [], more: 0 }, str = v => typeof v === 'string' ? v : '', own = name.replace(/^mcp__.*?__/, '');
  if (name === 'Bash') Object.assign(e, shell(str(i.command), cwd));
  else if (/^(Read|NotebookRead)$/.test(name)) e.reads = [str(i.file_path || i.notebook_path)].filter(Boolean); else if (/^(Edit|MultiEdit|Write|NotebookEdit)$/.test(name)) e.writes = [str(i.file_path || i.notebook_path)].filter(Boolean);
  else if (/^(Grep|Glob|LS)$/.test(name)) e.look = true; else if (name === 'WebFetch') e.web = str(i.url).slice(0, 500); else if (name === 'WebSearch') e.search = cut(i.query, 100);
  else if (/^(Agent|Task)$/.test(name)) e.helper = cut(i.description, 80) || 'A helper'; else if (name === 'AskUserQuestion') e.ask = true; else if (name === 'Skill') e.skill = cut(i.skill, 60);
  else if (own !== name) { if (own === 'create_pull_request') e.ship = 'pr'; else if (own === 'read_chat') e.chat = str(i.chat); else if (own === 'decisions' && str(i.decision)) e.decision = cut(i.decision, 60); else if (/^(briefing|read_|status|find|decisions)/.test(own)) e.look = true; }
  e.k = e.ship ? 'ship' : e.check ? 'check' : e.writes.length ? 'write' : e.helper ? 'help' : e.ask ? 'ask' : e.reads.length || e.more || e.look || e.web || e.search || e.skill || e.chat || e.decision ? 'look' : 'other'; return e;
}
const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => String(x.text)).join('\n') : '';
/** How many failed, as the output says it: a number, 0 for "none failed", or null when it does not say. */
export function failedIn(text) { const N = [...text.slice(-20_000).matchAll(/(?:^|[^\w.])(\d{1,6}) (?:tests? )?(?:failed|failing|failures?|errors?)\b|(?:^|\W)(?:fail|failed|failures|errors)[ :=]+(\d{1,6})\b/gim)].map(m => +(m[1] ?? m[2])); return N.find(n => n) ?? (N.length || /\b\d+ (?:passed|passing)\b|^(?:OK|PASS|All .{0,40}pass(?:ed)?)\b/im.test(text) ? 0 : null); }
export const blank = () => ({ at: 0, rest: Buffer.alloc(0), ev: [], open: new Map(), signs: false, now: '', from: 0, seen: 0, idle: 0, wait: 0, over: false, brief: null });
/** Adds one line of a record to what is known of it. */
export function take(r, l) {
  let j; try { j = JSON.parse(l); } catch { return; } if (!j || j.isSidechain || j.isMeta || j.attachment?.isMeta || j.isCompactSummary) return;
  const t = Date.parse(j.timestamp), m = j.message, c = m?.content, queued = j.attachment?.type === 'queued_command'; if (!(t > 0) || !['assistant', 'user'].includes(j.type) && !queued) return;
  r.from ||= t; r.seen = Math.max(r.seen, t); const add = e => { r.ev.push({ t, e: 0, wait: r.wait, ...e }); r.wait = 0; return r.ev.at(-1); };
  if (j.type === 'assistant') {
    const T = Array.isArray(c) ? c.filter(x => x?.type === 'tool_use') : []; r.over = !T.length && !!m.stop_reason && m.stop_reason !== 'tool_use'; r.idle = r.over ? t : 0;
    for (const x of T) {
      r.now = doing(x.name, x.input || {}); if (QUIET.test(x.name) || r.open.has(x.id)) continue; const e = add(stepOf(String(x.name || ''), x.input || {}, j.cwd || '')); r.open.set(x.id, e);
      if (x.name === 'Bash' && !x.input?.description) r.now = e.check ? `Running the ${e.check}` : e.writes.length ? `Changing ${base(e.writes[0])}` : e.reads.length ? `Reading ${base(e.reads[0])}` : r.now; // most commands have no description
    } return;
  }
  if (r.idle) { r.wait += t - r.idle; r.idle = 0; } if (!queued) { r.over = false; r.now = ''; } // the time between an answer and the next message is nobody's work
  for (const x of Array.isArray(c) ? c.filter(y => y?.type === 'tool_result') : []) {
    const e = r.open.get(x.tool_use_id); if (!e || e.e) continue; const out = textOf(x.content), u = j.toolUseResult; e.e = t; r.open.set(x.tool_use_id, { e: t });
    if (e.ask) { r.wait += t - e.t; if (u?.answers && typeof u.answers === 'object') e.answers = Object.entries(u.answers).slice(0, 4).map(([q, a]) => [cut(q, 160), cut(Array.isArray(a) ? a.join(', ') : a, 160)]); continue; }
    if (x.is_error && /user doesn't want to|user rejected/i.test(out)) { e.no = true; e.reads = []; e.writes = []; continue; }
    if (e.check) { const n = failedIn(out); e.n = n || 0; e.bad = !!x.is_error || n > 0; e.ok = !e.bad && (n === 0 || e.alone && !/running in (the )?background/i.test(out)); }
    else if (x.is_error) { e.bad = true; e.reads = []; e.writes = []; }
    if (e.writes.length && (u?.type === 'create' || /created successfully/.test(out))) e.fresh = true;
    if (e.ship === 'pr' && !e.bad) e.pr = +(/\/pull\/(\d{1,9})\b/.exec(out) || [])[1] || 0;
  }
  const said = textOf(queued ? j.attachment.prompt : c).trim(), w = said && whose(j, said); if (!w) return;
  const signed = !!(j.origin || j.attachment?.origin), first = r.brief === null; r.signs ||= signed; if (first) r.brief = said.slice(0, 30_000); if (first && /(^|\n)Your task: /.test(said)) return; // the task the ADE gave it is shown as its task
  add({ k: 'said', reads: [], writes: [], more: 0, who: w.owner ? 'owner' : 'other', signed, say: cut(w.owner, 110) });
}

// ---------- many steps as few entries
const isDoc = f => /\.(md|mdx|txt|pdf|rst|adoc|docx?|csv|excalidraw|png|jpe?g|webp|gif|svg)$/i.test(f) || /(^|\/)product\/.*\.ya?ml$/.test(f);
const names = L => { const N = uniq(L.map(base)); return N.length ? N.slice(0, 3).join(', ') + (N.length > 3 ? ` and ${N.length - 3} more` : '') : ''; };
function verdict(C, later) {
  const last = C.at(-1), first = C.find(e => e.bad), n = first?.n ? `${first.n} failed` : 'failed';
  return last.bad ? `${last.n ? last.n + ' failed' : 'failed'}${later(last) ? ', passed later' : ''}` : first ? `${n}, then ${last.ok ? 'passed' : 'ran again'}` : last.ok ? 'passed' : '';
}
function describe({ ev }, later, chat, signs) {
  const all = k => ev.flatMap(e => e[k] || []), R = uniq(all('reads')), W = uniq(all('writes')), more = ev.reduce((n, e) => n + e.more, 0), docs = R.filter(isDoc), code = R.length - docs.length, T = [], sub = [];
  const fresh = uniq(ev.filter(e => e.fresh).flatMap(e => e.writes)).length, tests = ev.filter(e => e.check === 'tests'), checks = ev.filter(e => e.check === 'checks'), fixing = ev[0].k === 'check' && W.length, pages = uniq(all('web')).length, searches = ev.filter(e => e.search).length, helpers = all('helper'), S = ev.filter(e => e.k === 'said');
  const mine = e => chat && e.who === 'owner' && (e.signed || !signs); // words with no record of who wrote them are not shown as the owner's
  if (S.length) T.push(S.length === 1 ? mine(S[0]) ? `you wrote: “${S[0].say}”` : 'a message came in' : S.every(mine) ? `you wrote ${S.length} messages` : `${S.length} messages came in`);
  if (W.length && !fixing) T.push(fresh === W.length ? `wrote ${many(fresh, 'new file')}` : `changed ${many(W.length, 'file')}${fresh ? `, ${fresh} of them new` : ''}`);
  for (const [C, what] of [[tests, 'the tests'], [checks, tests.length ? 'other checks' : 'the checks']]) if (C.length) { const v = verdict(C, later), s = C.at(-1).e ? `ran ${what}${v && ': ' + v}` : `started ${what}`; C === checks && tests.length ? sub.push(big(s)) : T.push(s); }
  if (fixing) sub.unshift(`Changed ${many(W.length, 'file')} on the way`);
  const ship = ev.filter(e => e.ship && !e.bad), pr = ship.findLast(e => e.pr); if (ship.length) T.push(pr ? `opened pull request ${pr.pr}` : ship.some(e => e.ship === 'pr') ? 'opened a pull request' : ship.some(e => e.ship === 'push') ? 'sent its work to GitHub' : 'saved its work in git');
  const read = docs.length || code || more ? `read ${more ? 'at least ' : ''}${[docs.length && many(docs.length, 'document'), (code || !docs.length) && many(code + (docs.length ? 0 : more && !code ? 1 : 0), docs.length ? 'code file' : 'file')].filter(Boolean).join(' and ')}` : '', web = [pages && `read ${many(pages, 'web page')}`, searches && 'searched the web'].filter(Boolean), looked = [read, ...web].filter(Boolean);
  if (ev.some(e => e.ask)) T.push('asked you a question'); if (helpers.length) T.push(`started ${helpers.length === 1 ? 'a helper' : helpers.length + ' helpers'}`);
  if (looked.length) T.length ? sub.push(big(looked.join(', '))) : T.push(...looked); else if (!T.length && ev.some(e => e.look)) T.push('looked through the files');
  if (!T.length) T.push(ev.some(e => e.skill) ? `read how to: ${ev.find(e => e.skill).skill}` : `did ${many(ev.length, 'other step')}`); const N = names(W.length ? W : R); if (N) sub.push(N); if (helpers.length) sub.push(names(helpers));
  const bad = ev.filter(e => e.bad && !e.check), lost = bad.filter(e => !later(e)).length, no = ev.filter(e => e.no).length, last = [tests, checks].map(C => C.at(-1)).filter(e => e?.bad && !later(e)).length;
  const quiet = [bad.length - lost && `${many(bad.length - lost, 'step')} failed at first, then worked`, lost && `${many(lost, 'step')} did not work`, no && `You said no to ${many(no, 'step')}`].filter(Boolean).join('. ');
  return { at: ev[0].t, end: Math.max(...ev.map(e => e.e || e.t)), kind: ev.toSorted((a, b) => RANK.indexOf(a.k) - RANK.indexOf(b.k))[0].k, title: cut(big(T.slice(0, 3).join(', ')), 200), sub: cut(sub.join('. '), 240), quiet, ...(last && { bad: true }) };
}
const RANK = ['ship', 'check', 'write', 'ask', 'help', 'said', 'look', 'other'];
/** About `most` entries at the most, oldest first. A choice is an entry of its own and never disappears into another. */
export function group(ev, choices = [], { most = MOST, chat = false, signs = false } = {}) {
  const good = new Map(), key = e => e.check || e.tool, N = [...choices].sort((a, b) => a.at - b.at), E = []; let c = null, wrote = false;
  for (const e of ev) if (e.check ? e.ok : e.e && !e.bad && !e.no) good.set(key(e), e.t); const later = e => good.get(key(e)) > e.t;
  for (const e of ev) {
    while (N[0]?.at <= e.t) { E.push({ choice: N.shift() }); c = null; }
    const failed = c?.ev.findLast(x => x.check)?.bad, stays = c && (e.k === c.k || e.k === 'other' && c.k !== 'said' || c.k === 'write' && e.k === 'look' || c.k === 'check' && failed && wrote && ['look', 'write'].includes(e.k));
    if (c && !stays && e.k !== 'said' && (c.k === 'other' || c.k === 'look' && e.k === 'write' && wrote && c.ev.length < 4)) c.k = e.k, c.ev.push(e); // a short look before a change is part of it
    else if (stays) c.ev.push(e); else E.push(c = { k: e.k, ev: [e] });
    wrote ||= e.k === 'write';
  }
  for (const x of N) E.push({ choice: x });
  for (const room = Math.max(6, most - choices.length); E.filter(x => x.ev).length > room;) { // the smallest neighbours join first, and what happened last stays apart
    let at = 0, least = Infinity; for (let i = 1; i < E.length; i++) { const [a, b] = [E[i - 1], E[i]]; if (!a.ev || !b.ev) continue; const n = a.ev.length + b.ev.length + (a.k === b.k ? 0 : 2) + (i > E.length - 3 ? 1e6 : 0); if (n < least) [at, least] = [i, n]; }
    if (!at) break; const [b] = E.splice(at, 1); E[at - 1] = { k: E[at - 1].k, ev: [...E[at - 1].ev, ...b.ev] };
  }
  return E.map(x => x.choice ? { at: x.choice.at, kind: 'choice', choice: x.choice } : describe(x, later, chat, signs));
}
const STAGES = ['Understand', 'Write', 'Check', 'Pull request', 'Merged'];
/** The time spent in each stage, without the time it waited for someone, and the stage it was in last. */
export function stages(ev, end) {
  const ms = [0, 0, 0, 0, 0]; let at = 0, wrote = false, failed = false;
  ev.forEach((e, i) => {
    if (e.k === 'write' && !failed) { at = 1; wrote = true; } else if (e.k === 'check' && wrote) { at = 2; failed = e.bad; } else if (e.ship && e.ship !== 'commit' && !e.bad) { at = 3; failed = false; }
    const next = ev[i + 1]; ms[at] += Math.max(0, (next ? next.t - next.wait : Math.max(end, e.e)) - e.t);
  });
  return { ms, at };
}
/** What an agent wrote under "what you decided" in its last words, for work that noted nothing. Only a part with that heading counts. */
export function decidedIn(text) {
  const L = String(text || '').split('\n'), head = l => /^\s*(?:#+\s+|\*\*[^*]+\*\*:?\s*$|[A-Z][^.!?]{2,50}:\s*$)/.test(l), i = L.findIndex(l => head(l) && /\b(decided|decisions?|choices?|chose)\b/i.test(l)); if (i < 0) return [];
  const rest = L.slice(i + 1), n = rest.findIndex(head), P = (n < 0 ? rest : rest.slice(0, n)).filter(l => l.trim()), B = P.filter(l => /^\s*(?:[-*•]|\d+[.)])\s/.test(l)); return (B.length ? B : P).slice(0, 8).map(l => cut(l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/[*`_]/g, ''), 240));
}

// ---------- what it worked from
const RULES = /(^|\/)(AGENTS|CLAUDE|GEMINI|REVIEW|CONTRIBUTING|GOVERNANCE|SKILL)(\.local)?\.md$|(^|\/)\.cursor\/rules\//, KNOWN = { 'AGENTS.md': 'Rules for agents', 'CLAUDE.md': 'Rules for Claude', 'REVIEW.md': 'Rules for review', 'CONTRIBUTING.md': 'Rules for contributing', 'README.md': 'About this folder' };
const GROUPS = ['The task', 'Your decisions', 'Other decisions', 'Rules', 'Documents', 'Code', 'Web pages', 'Chats', 'Also named'];
const title = f => KNOWN[base(f)] || (isDoc(f) ? big(base(f).replace(/\.\w+$/, '').replace(/[-_]+/g, ' ')) : base(f));
/** A path as the repo knows it, or '' outside it. */
const within = (f, roots) => { const g = f.replace(/^.*\/\.(?:claude\/)?worktrees\/[^/]+\//, ''); if (g !== f) return g; const d = roots.find(d => d && f.startsWith(d + '/')); return d ? f.slice(d.length + 1) : ''; };
/** The page here that shows a file of a product, or ''. */
function pageOf(f, p) {
  if (!p) return ''; const own = p.sub && f.startsWith(p.sub + '/') ? f.slice(p.sub.length + 1) : f, c = /\/use-cases?\/|\/use-cases\//.test('/' + own) && p.useCases?.find(u => base(own).toUpperCase().startsWith(u.id.toUpperCase()) && !/^\d/.test(base(own).slice(u.id.length)));
  return c ? `case:${p.id}|${c.id}` : p.pictures?.some(x => x.file === own) ? `picture:${p.id}|${own}` : p.drawings?.some(x => x.file === own) ? `view:${p.id}|system|${encodeURIComponent(p.id + '|' + own)}` : p.direction?.file === own ? `view:${p.id}|direction|` : p.choices?.some(x => x.file === own) ? `view:${p.id}|decisions|` : '';
}
export function sourcesOf({ ev, task, limits = '', choices, roots, p, s }) {
  const L = new Map(), put = (id, group, name, more = {}) => { if (!L.has(id)) L.set(id, { id, group, name: cut(name, 160), ...more }); return id; }, all = listOf(s);
  put('task', 'The task', task.name, { sub: cut(task.sub, 300), item: task.item || '' }); if (limits) put('limits', 'Your decisions', limits, { sub: 'Limits you set' });
  const file = (f, at = f) => { const g = RULES.test(at) ? 'Rules' : isDoc(at) ? 'Documents' : 'Code'; return put('file:' + at, g, f === at || g === 'Code' || g === 'Rules' ? title(at) : title(f), { sub: at === f && f[0] === '/' ? 'Outside this project' : cut(at, 160), ...page(at) }); }, page = at => { const item = pageOf(at, p), u = item.startsWith('case:') && p.useCases.find(u => item.endsWith('|' + u.id)); return { item, ...(u && { name: cut(u.title, 160), sub: u.id }) }; };
  const seen = f => { const at = within(f, roots); return at ? file(at) : /^\/(private\/)?(tmp|var\/folders)\/|\/\.claude\/(?!CLAUDE\.md)/.test(f) ? '' : file(f); };
  const web = u => { try { const x = new URL(u); return put('web:' + x.href, 'Web pages', x.hostname.replace(/^www\./, '') + (x.pathname === '/' ? '' : x.pathname), { url: x.protocol === 'https:' ? x.href : '' }); } catch { return ''; } };
  const decision = id => { const d = all.find(x => x.id && norm(x.id) === norm(id) && (!p || x.p === p.id)) || all.find(x => x.item === id || x.item.slice(x.item.indexOf(':') + 1) === id); return d && put(d.item, yours(d) ? 'Your decisions' : 'Other decisions', d.say, { sub: [d.id, d.by && !yours(d) ? 'by ' + d.by : ''].filter(Boolean).join(', '), item: d.item }); };
  const chat = id => { const c = s.chats.find(x => x.id === id); return put('chat:' + id, 'Chats', c?.name || 'A chat that has closed', { item: c ? 'chat:' + id : '' }); };
  for (const e of ev) { e.reads.forEach(seen); if (e.web) web(e.web); if (e.skill) put('skill:' + e.skill, 'Rules', `The ${e.skill} skill`); if (e.chat) chat(e.chat); if (e.decision) decision(e.decision); for (const [q, a] of e.answers || []) put(`said:${q}`, 'Your decisions', a, { sub: 'You answered: ' + q }); }
  const named = x => { // what an agent says a choice was based on
    if (/^(the )?task$/i.test(x)) return 'task'; if (/^https?:/i.test(x)) return web(x) || put('also:' + x, 'Also named', x); const d = decision(x); if (d) return d; if (s.chats.some(c => c.id === x)) return chat(x);
    const f = x.replace(/^\.\//, ''), at = f[0] === '/' ? within(f, roots) || f : f, hit = L.has('file:' + at) ? ['file:' + at] : [...L.keys()].filter(k => k.startsWith('file:') && k.endsWith('/' + at)); return hit.length === 1 ? hit[0] : NAME.test(at) ? file(at) : put('also:' + x, 'Also named', x);
  };
  const on = choices.map(c => uniq((c.based || []).map(named))), used = new Set(on.flat()), ids = [...L.keys()], short = id => 's' + ids.indexOf(id);
  return { on: on.map(x => x.map(short)), groups: GROUPS.flatMap(g => { const G = [...L.values()].filter(x => x.group === g).sort((a, b) => used.has(b.id) - used.has(a.id)), most = Math.max(g === 'Code' ? 4 : LIST, G.filter(x => used.has(x.id)).length); return G.length ? [{ name: g, L: G.slice(0, most).map(({ group, ...x }) => ({ ...x, id: short(x.id) })), more: Math.max(0, G.length - most) }] : []; }) };
}

// ---------- the choices agents note themselves
const TEXTS = { what: 160, why: 400, instead_of: 240 };
export function makeWork(cfg, { sources, drive }) {
  const file = path.join(cfg.data, 'choices.json'), R = new Map(); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 }); let S = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(S), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  const runById = (L, id) => L.findLast(x => x.was?.includes(id)) || L.find(x => x.id === id); // what it was started again as comes first
  const inCopy = (r, dir) => !!r.copy && (dir === r.copy || dir.startsWith(r.copy + path.sep)), slug = d => d.replace(/[^A-Za-z0-9]/g, '-');
  const git = (dir, ...a) => new Promise(ok => execFile('git', ['--no-optional-locks', '-C', dir, '-c', 'core.quotePath=false', ...a], { timeout: 10_000, maxBuffer: 8e6 }, (e, out) => ok(e ? null : String(out))));
  async function read(f) {
    const s = fs.statSync(f, { throwIfNoEntry: false }); if (!s) return null; let r = R.get(f); if (!r || s.size < r.at) r = blank(); R.delete(f); R.set(f, r); if (R.size > 6) R.delete(R.keys().next().value); // only what was looked at last is kept
    await (r.job ||= (async () => { for (let was = -1; r.at < s.size && r.at !== was;) { was = r.at; for (const l of added(r, f, Math.min(s.size, r.at + PIECE))) take(r, l); await new Promise(setImmediate); } })().finally(() => { r.job = null; })); return r;
  }
  /** The chat the ADE started in this folder: the first record there, since nobody else worked in it before. */
  const firstIn = dir => { const d = path.join(cfg.chats, slug(dir)); try { return fs.readdirSync(d).filter(f => f.endsWith('.jsonl')).map(f => path.join(d, f)).map(f => [fs.statSync(f).birthtimeMs, f]).sort((a, b) => a[0] - b[0])[0]?.[1]; } catch { return ''; } };
  /** What git says its own copy holds that its start did not. null when the copy is gone. */
  async function made(r) {
    if (!r.copy || !r.base || !fs.existsSync(r.copy)) return null; const [d, n] = await Promise.all([git(r.copy, 'diff', '--name-status', '-z', '--no-renames', r.base), git(r.copy, 'ls-files', '-o', '--exclude-standard', '-z')]); if (d === null || n === null) return null;
    const D = d.split('\0'), F = []; for (let i = 0; i + 1 < D.length; i += 2) if (D[i + 1] !== DONE) F.push([D[i], D[i + 1]]); const fresh = n.split('\0').filter(f => f && f !== DONE); return { files: F.length + fresh.length, fresh: F.filter(x => x[0] === 'A').length + fresh.length, names: names([...F.map(x => x[1]), ...fresh]) };
  }
  return {
    /** Keeps a choice with the work it belongs to: the one named, or else the chat that is calling. */
    async note(chat, { what, why, instead_of = '', based_on = [], run = '' }) {
      if (!Array.isArray(based_on) || based_on.some(x => typeof x !== 'string')) throw new Error('"based_on" must be a list of file paths, decision IDs or addresses.');
      const { runs } = drive.view((await sources.state()).products), r = run ? runById(runs, run) : chat && runs.find(x => inCopy(x, chat.dir)); if (run && !r) throw new Error('No such piece of work. Use an ID from status.');
      if (run && chat && !inCopy(r, chat.dir)) throw new Error('That piece of work belongs to another agent.'); if (!r && !chat) throw new Error('The app could not tell which work this is about. Give its ID as "run".');
      const k = r ? 'run:' + r.id : 'chat:' + chat.id, L = S[k] || []; if (L.length >= 40) throw new Error('40 choices are noted already. Note only real ones.');
      const c = { at: Date.now(), what: cut(what, TEXTS.what), why: cut(why, TEXTS.why), instead: cut(instead_of, TEXTS.instead_of), based: based_on.map(x => cut(x, 300)).filter(Boolean).slice(0, 8) }; if (!c.what || !c.why) throw new Error('Say what was chosen, and why.');
      delete S[k]; S[k] = [...L, c]; for (const old of Object.keys(S).slice(0, -300)) delete S[old]; save(); return 'Noted.';
    },
    /** Everything the page shows about one item, or null when it is not listed. */
    async look(item) {
      const s = await sources.state(), { runs } = drive.view(s.products), [kind, id] = [item.slice(0, item.indexOf(':')), item.slice(item.indexOf(':') + 1)], c = kind === 'chat' && s.chats.find(x => x.id === id), r = kind === 'run' ? runById(runs, id) : c && runs.find(x => inCopy(x, c.dir)); if (!r && !c) return null;
      const p = s.products.find(x => x.id === (r || c).p), claude = c || /^claude(\||$)/.test(r.agent || ''), f = c ? path.join(cfg.chats, slug(c.dir), c.id + '.jsonl') : claude && r.copy ? firstIn(path.join(r.copy, p?.sub || '')) : '', x = f ? await read(f) : null, ev = x?.ev || [], on = c ? c.state === 'Working' : ['starting', 'working'].includes(r.state);
      const noted = S[r ? 'run:' + r.id : 'chat:' + c.id] || (r && c && S['chat:' + c.id]) || [], choices = (noted.length ? noted : decidedIn(r?.summary).map(what => ({ at: x?.seen || r.at, what, why: '', instead: '', based: [], last: true }))).map((y, n) => ({ ...y, id: `${y.at}-${n}` }));
      const roots = [r?.copy, c?.dir, p?.repoDir, p?.dir], step = r?.step?.split(':')[0], limits = r && x?.brief?.includes('\n\nRules:\n') ? /^- From the owner: (.+)$/m.exec(x.brief.slice(x.brief.lastIndexOf('\n\nRules:\n')))?.[1] : '';
      const src = sourcesOf({ ev, choices, roots, p, s, limits, task: r ? { name: r.title, sub: r.task === r.title ? '' : r.task, item: step && p?.useCases?.some(u => u.id === step) ? `case:${p.id}|${step}` : '' } : { name: c.asked || 'Not found in the recent part of the chat.', sub: 'What you last asked' } }); choices.forEach((y, n) => { y.on = src.on[n]; delete y.based; });
      const T = stages(ev, on ? Date.now() : x?.seen || 0), wrote = uniq(ev.flatMap(e => e.writes)).map(w => within(w, roots)).filter(w => w && w !== DONE), fresh = uniq(ev.filter(e => e.fresh).flatMap(e => e.writes)).map(w => within(w, roots)).filter(w => wrote.includes(w)).length, saved = +/(\d+) files? changed/.exec(r?.files || '')?.[1] || 0, own = r && (await made(r) || saved && { files: saved, fresh: 0, names: '' }); // once its copy is gone, what was saved from it
      const n = r?.pr || ev.findLast(e => e.pr)?.pr || 0, pr = n && p?.repo ? { n, state: p.prStates?.[n] || '', open: !!p.prs?.some(y => y.n === n), files: p.prs?.find(y => y.n === n)?.files?.length || 0, at: p.prs?.find(y => y.n === n)?.at || 0 } : null, merged = r?.state === 'merged' || pr?.state === 'MERGED';
      const at = merged ? 4 : r && ['review', 'ready'].includes(r.state) || pr ? 3 : ev.length ? T.at : r?.state === 'proposed' ? -1 : own?.files ? 1 : 0; if (pr?.at && !merged && at === 3) T.ms[3] = Math.max(T.ms[3], Date.now() - pr.at);
      return {
        steps: ev.length > 0, why: ev.length ? '' : r?.state === 'proposed' ? 'It has not started yet.' : !claude ? r.agent === 'cloud' || !r.agent ? 'It runs in the cloud, so its steps are not available here.' : `${cut(r.who, 60)} keeps no record the ADE can read, so its steps are not available.` : x ? 'It has not done anything yet.' : 'No record of its steps was found on this computer.',
        on, now: !on ? '' : x && !x.over && x.now ? cut(x.now, 90) : ev.length ? 'Thinking' : 'Working', from: x?.from || 0, seen: x?.seen || 0, entries: group(ev, choices, { chat: !r, signs: x?.signs }), choices: choices.length, sources: src.groups,
        made: { ...(own || { files: wrote.length, fresh, names: names(wrote) }), known: !!(own || ev.length), pr },
        stages: r || wrote.length || pr ? STAGES.map((name, i) => ({ name, ms: Math.round(T.ms[i] / 1000) * 1000, state: i === at ? 'now' : i < at || T.ms[i] ? 'done' : 'next' })) : null,
      };
    },
  };
}
