// One list of what was decided, from the repo's own decision documents and from past chats. The server, the agents' tools and the page all use this.
// Two decisions are the same, or one replaces another, only where a record says so: an ID that exists in that product, or a commit. Never from similar words.
export const plain = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]{1,3}|~~/g, '').replace(/\s+/g, ' ').trim();
const REF = '(?<![\\w-])(?:(?:D|DR|DEC|ADR)-\\d+|(?:ADR|Decision) #?\\d+)(?!\\w)', REFS = `((?:decisions? )?${REF}(?:(?:,? and|,|,? &| ?\\+| ?/) ${REF}| ?[/+]${REF}| \\(and ${REF}\\))*)`, LI = '[ \\t]*(?:[-*+][ \\t]+)?', rx = (...a) => new RegExp(...a);
const ID = rx(REF, 'gi'), ID1 = rx(`^\\W*(${REF})`, 'i'), DATE = /\b(20\d\d-\d\d-\d\d)\b/, DAY = '20\\d\\d-\\d\\d-\\d\\d', MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*', WHEN = `(?:(?:on|in|since|as of) )?(?:${DAY}|(?:\\d{1,2} )?${MONTH}(?: \\d{1,2},?)?(?: 20\\d\\d)?|20\\d\\d)(?![\\w-])`, STAMP = rx(`${DAY}|\\b(?:on|in|since|of|\\d{1,2}) ${MONTH}\\b|\\b${MONTH} \\d+`, 'gi');
// THE RULE. An older decision is replaced only by a statement with nothing left over: who ("this", or this entry's ID), the verb, the IDs, and at most a date, a "see ..." or a reason.
// Anything else left over means it still holds: partly changed when the change is clear, or only mentioned when the words deny it, doubt it, plan it or undo it
const SUBJECT = `(?:(?:update|edit|note|correction)\\b(?:[ ,(]*${DAY}\\)?)?\\s*[:,—–-]+ *)?(?:(?:later|since|since then|now|as of ${DAY}|${DAY})[,:]? )?(?:(?:this|it)(?: decision| entry| ADR)? )?(?:(?:is|was|has been) )?(?:(?:now|later|since) )?`, LEFT = `(?: \\(?${WHEN}\\)?| \\(?see [^()]*\\)?)?[\\])]?\\s*(?:[.!;]?$|(?::| because\\b).*$)`;
const PASSIVE = `\\b(?:superseded|replaced)(?: in part| partly| partially)? by:? ${REFS}`, ACTIVE = `\\b(?:supersedes|replaces|changes|amends)(?: and (?:supersedes|replaces))?:? (?:parts? of )?${REFS}`, IN = `\\b(?:supersedes|replaces|changes|amends):? [^,.;:()…]{1,80}? (?:of|in) ${REFS}`, ABOUT = `\\b(?:supersed|replac|chang|amend|revers|revert|overrid|obsolet|withdr|deprecat|retir)\\w*(?: and \\w+)?(?: by)?:? (?:(?:parts? of|the|earlier|old) )*${REFS}`;
const DOUBT = /\b(?:not|never|no|nothing|none|neither|nor|nobody|without|cannot|instead|rather|would|will|may|might|could|should|if|until|unless|when|once|whether|expected|to be|propos\w*|options?|consider\w*|alternatives?|drafts?|todo|tbd|maybe|said|wrong|who|whoever|what|whatever|any|anyone|anything|every|each|before|again|restored|revert\w*|reject\w*|withdrawn|undone)\b|n['’]t\b|\?/i, LIMIT = /\b(?:part|partly|partially|only|except|excluding|but|just|some|mostly|mainly|still|holds?|stands?|rest|for)\b/i, TURN = /^\W*(?:but|only|except|however|though|partly|in part|not|no|unless|until|if|rejected|withdrawn|for|the rest)\b/i, OPTIONS = /\b(?:alternatives?|options?|considered|rejected|proposals?)\b/i;
export const norm = id => id.toUpperCase().replace(/[ #-]+0*(?=\d)/, '-'), known = (id, L) => L.includes(id) ? id : L.find(x => norm(x) === norm(id)) || '', num = x => +/\d+/.exec(x.id || '')?.[0] || 0;
const refs = (s, ids) => [...new Set((s.match(ID) || []).map(x => known(x, ids)).filter(Boolean))];
// What an entry says itself. Left out: struck text, inline code, file paths, and quotes of something else. A quote that starts with this entry's status, or with what replaced it, is its own note
const NOTE = rx(`^(?:status\\s*:|${SUBJECT}(?:partly |partially )?(?:superseded|replaced)\\b)`, 'i'), STRUCK = /~~[^~\n]+~~|<(s|del|strike)>[^]*?<\/\1>|<!--[^]*?-->/gi, GAP = ' … ';
const own = text => text.replace(STRUCK, ' ').replace(/(?:^[ \t]*>.*(?:\n|$))+/gm, (q, at, all) => { const t = q.replace(/^[ \t>]+(?:\[!\w+\])?/gm, '').replace(/\s*\n\s*/g, ' ').trim(); return /:\W*$/.test(all.slice(0, at)) || !NOTE.test(plain(t).replace(/^[-+] /, '')) ? '\n' : t + '\n'; });
const noPaths = s => s.replace(/[^\s()[\]"'“”<>,;:|—–]*[a-z]-\d[^\s()[\]"'“”<>,;:|—–]*/gi, w => w.includes('/') && !w.split('/').every(x => /^\W*([a-z]+-)?\d+\W*$/i.test(x)) || /\.[a-z]{1,5}\W*$/.test(w) ? GAP : w);
/** "D-1 to D-3" becomes "D-1, D-2, D-3". Not when something moved from one to the other. One over 1,000 long is a mistake, and names nothing. */
const ranged = s => s.replace(/(?<![\w-])([a-z]+-|(?:ADR|Decision) #?)(\d+)(?:(?:\s+(?:to|through|thru)\s+|[-–—]|\.\.+|\s+[-–]\s+(?=\S+(?:[.,;:)\]]|\s*$|\s+and\b)))\1(\d+)|–(\d+))(?![\w-]|\.\d)/gi, (all, k, a, b, c, at) => { const [x, y] = [+a, +(b ?? c)].sort((m, n) => m - n); return y - x > 1000 ? GAP : /\b(mov|renam|renumber|switch|compar|prefer)\w*\b[^.;]*$/i.test(s.slice(0, at)) ? all : Array.from({ length: y - x + 1 }, (_, n) => k + (x + n)).join(', '); });
const idsIn = s => ranged(noPaths(plain(s))), words = s => idsIn(s.replace(/(`+)[^`\n]+\1/g, GAP));
/** The value of a line such as "- **Replaces:** D-7". */
export const field = (text, name) => { const m = rx(`(?:^${LI}|[ \\t])\\*\\*${name}:?\\*\\*:?[ \\t]*(.*?)(?=[ \\t]\\*\\*|$)|^${LI}${name}:[ \\t]*(.*)$`, 'im').exec(text); return m ? plain(m[1] ?? m[2]) : ''; };
const statusLine = text => { const m = /(?:^|\n)(?:(?:> ?)*(?:[-*+] +)?[*_]*status[*_]*\s*:|[ \t]*\|[\s*_]*status[\s*_:]*\||#+ +status[^\n]*\n\s*)[^\w\n]*([a-z]+)\b([^\n]*)/i.exec(text.replace(STRUCK, '').replace(/^\s*(```|~~~)[^]*?^\s*\1.*$/gm, '').split(rx(`^#+ .*${OPTIONS.source}`, 'im'))[0]); return m ? [m[1].toLowerCase(), m[2].match(/^\s?/)[0] + words(m[2]).replace(/\s*\|.*$/, '')] : ['', '']; };
/** The entry's own status: a line "Status: ...", a table row, or the first line under a heading "Status". What limits it, as in "Superseded in part", is not a status. */
export const statusIn = text => {
  const [w, s] = statusLine(text); if (!/^(accepted|superseded|deprecated|rejected|reversed|replaced|proposed|draft|withdrawn)$/.test(w)) return '';
  const whole = w === 'accepted' || (/^(superseded|replaced)$/.test(w) ? rx(`^(?: by:? ${REFS})?${LEFT}`, 'i').test(s) : rx(`^(?: by [^,.;:]*| in favou?r of [^,.;:]*| ${WHEN})?\\s*(?:$|[,.;:(—–-])`, 'i').test(s) && !/accepted|approved/i.test(s)); return whole && (w === 'accepted' || !LIMIT.test(s) && !/^[^.;]*\?/.test(s)) ? w : '';
};
// Only an entry that is in force can replace or change another: one without a status, or with one of these
const IN_FORCE = /^(|accepted|approved|active|decided|final|done|implemented|adopted|superseded|supersedes|replaced|replaces|changes|amends|partly|partially|deprecated)$/;
/** The use cases a text names, each with the requirements named right after it. Only ones this product has. */
export function usesIn(text, cases) {
  const L = []; let now = null, end = 0;
  for (const m of text.matchAll(/(?<![\w-])[A-Z]+-\d+(?!\w)/g)) {
    const id = known(m[0], cases.map(c => c.id));
    if (id) { now = L.find(x => x.id === id); if (!now) L.push(now = { id, needs: [] }); }
    else if (now && /^(AC|EV)-/.test(m[0]) && /^[\s,;(/:&]*(and\s+)?$/.test(text.slice(end, m.index))) { const n = known(m[0], (cases.find(c => c.id === now.id).needs || []).map(x => x.id)); if (n && !now.needs.includes(n)) now.needs.push(n); }
    else now = null;
    end = m.index + m[0].length;
  }
  return L;
}
const KEY = /^(status|supersedes|replaces|changes|amends|superseded by|replaced by)\s*:\s*/i, META = /^(status|supersedes|replaces|changes|amends|superseded by|replaced by|date|by|decided|decided by|decided on|use cases|owner|deciders?|authors?)\s*:/i;
/** Lists under "Supersedes:" and tables, as plain lines such as "Supersedes: D-3, D-4". */
const flat = (text, self) => text.replace(/^\s*(```|~~~)[^]*?^\s*\1.*$/gm, '').replace(/(^|\n[ \t]*\n)(?:(?: {4}|\t)(?!\s*(?:[-*+]|\d+[.)])\s).*(?:\n|$))+/g, '$1')
  .replace(/^([ \t]*(?:[-*+] )?[*_]*(?:supersedes|replaces|changes|amends|superseded by|replaced by)[*_]*:[*_]*)[ \t]*\n((?:[ \t]*[-*+] .*(?:\n|$))+)/gim, (_, k, L) => `${k} ${L.trim().split('\n').map(x => x.replace(/^\s*[-*+] /, '').trim()).join(', ')}\n`)
  .replace(/(?:^[ \t]*\|.*(?:\n|$))+/gm, T => {
    const R = T.trim().split('\n').map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => plain(x))), head = /^[\s:-]+$/.test(R[1]?.join('') || 'x') ? R[0] : null, me = head?.findIndex(h => /^(id|decision|adr)$/i.test(h)) ?? -1;
    return '\n' + R.filter(r => !/^[\s:-]*$/.test(r.join(''))).flatMap(r => KEY.test(r[0] + ':') && r.length === 2 ? [`${r[0].replace(/:$/, '')}: ${r[1]}`] : head && r !== head && head.some(h => KEY.test(h + ':')) ? me >= 0 && norm(r[me]) !== norm(self) ? [] : head.flatMap((h, i) => me < 0 && /^status|by$/i.test(h) ? [`- ${r[0]}: ${/^status/i.test(h) ? '' : h} ${r[i] || ''}`] : KEY.test(h + ':') ? [`${h}: ${r[i] || ''}`] : []) : ['- ' + r.join(' , ')]).join('\n') + '\n\n';
  }).replace(/(?:\n[ \t]*)?\n[ \t]+(?![-*+] |\d+[.)] |[ \t])/g, ' ').replace(/\n(?=[a-z])(?![a-z -]+:)/g, ' ');
/** What a text says about other decisions: [ID, 'replaces', 'changes' or 'near', how sure]. `by`: what others do to this one. */
function saysOf(title, text, ids, self = '') {
  const to = [], by = [], units = [], had = {}; let skip = 0, under = 0, state = false, list = false;
  const add = (L, s, kind, sure) => { for (const id of refs(s, ids)) if (id !== self) L.push([id, kind, sure]); };
  const head = words(title).replace(ID1, ''); units.push({ t: head.replace(/[([][^()[\]]*[)\]]/g, ' ').replace(/^[\s:.,—–-]+/, ''), whole: true }); for (const m of head.matchAll(/[([]([^()[\]]*)[)\]]| [—–-] ([^()[\]]*)$/g)) units.push({ t: m[1] ?? m[2], whole: true });
  for (const l of flat(text, self).split('\n')) {
    const h = /^(#+) +(.*)/.exec(l); if (h) { const n = h[1].length, t = plain(h[2]); if (n <= skip) skip = 0; if (!skip && OPTIONS.test(t)) skip = n; state = /^status\b/i.test(t); under = state ? 0 : n; list = false; continue; }
    const bullet = /^\s*([-*+]|\d+[.)])\s/.test(l); if (skip || list && (bullet || !l.trim())) continue; list = OPTIONS.test(l) && /:[\s*_]*$/.test(l); if (list) continue;
    let first = true, meta = true; for (const f of l.replace(/^\s*(?:(?:[-*+]|\d+[.)])\s)?\s*/, '').split(/[\s·]+(?=\*\*[A-Z][^*:\n]{1,40}:\*\*)/)) { // one line can hold several "**Key:** value"
      const t = words(f), k = KEY.exec(t); meta &&= first || META.test(t); units.push({ t, key: k?.[1].toLowerCase(), whole: k ? meta && !(bullet && /^\s/.test(l)) : state || !under && !bullet, status: state }); if (!META.test(t)) meta = false; first = false;
    }
  }
  const all = units.flatMap(u => { const key = u.key && u.key !== 'status' ? u.key : '', t = u.key === 'status' ? u.t.replace(KEY, '') : u.t, S = t.split(/(?<=[.!?])\s+/), line = /^(replaces|changes|supersedes|amends)$/.test(key) ? /^[rs]/.test(key) ? 'replaces' : 'changes' : ''; if (line) had[line] = true; return S.map((s, n) => ({ ...u, s, whole: u.whole && (!n || u.key === 'status'), line: n ? '' : line, key: n ? '' : key, status: u.status || u.key === 'status' })); });
  all.forEach(({ s, whole, line, key, status }, n) => {
    const next = all[n + 1]?.s || '', turned = TURN.test(next) || OPTIONS.test(next) || all.some(x => /^(?:scope|applies to)\s*:/i.test(x.s)), bare = s.replace(STAMP, ''), doubt = m => { const end = s.indexOf(m) + m.length; return s.includes('?') || DOUBT.test((s.slice(0, end) + s.slice(end).replace(/^(?::| because\b).*$/i, '')).replace(STAMP, '')); }; // a reason after the IDs may say "not"
    const about = (t, me) => { const pre = (t.match(ID) || []).filter(x => norm(x) !== norm(self)); return !t.includes('…') && (!pre.length || me && /^\W*(?:this|it)\b/i.test(t)); }; // false: the sentence is about another entry, or a file
    const except = rx(`${REF}.*?\\b((?:except|excluding|not)\\b.*)`, 'i').exec(s)?.[1] || '', left = L => refs(L, ids).filter(id => !refs(except, ids).includes(id)).join(', ');
    // Each part of "Supersedes D-3, and it changes D-4" is a statement of its own. Brackets are too, but never about all of a decision
    const inBr = [...s.matchAll(/\(([^()]*)\)/g)].filter(m => rx(ABOUT, 'i').test(m[1]) && !rx(`${REF}\\s*$`, 'i').test(s.slice(0, m.index))).map(m => ({ c: m[1], br: true })), parts = s.replace(rx(`^((?:${REF})?)\\s*(?=supersede|replace)`, 'i'), (m, id) => id && norm(id) === norm(self) ? '' : m).split(rx(`(?<!supersedes|replaces)(?:,? and|,|;) (?=(?:(?:it|this) )?(?:also )?(?:supersedes|replaces|changes|amends|superseded|replaced)\\b)|; `, 'i')), told = parts.every(t => rx(ABOUT, 'i').test(t) || rx(`^(?:see\\b|accepted\\b(?: ${WHEN})?\\W*$)`, 'i').test(t.trim())); // false: a part of the sentence says something more
    for (const { c: raw, br } of [...parts.map(c => ({ c })), ...inBr]) {
      const c = (br ? raw : inBr.reduce((t, b) => t.replace(`(${b.c})`, ''), raw)).replace(rx(`^\\W*(${REF}) (?=(?:is|was|has|supersede|replace|change|amend))`, 'i'), (m, id) => norm(id) === norm(self) ? '' : m).replace(/^accepted[,;:]? (?:but )?/i, '').trim();
      const strict = (V) => { const m = rx(`^${SUBJECT}(?:also )?${V}${LEFT}`, 'i').exec(c); return m && told && !br && !turned && !DOUBT.test(bare) && !LIMIT.test(bare) ? m : null; };
      for (const [L, V, mine] of [[by, PASSIVE, whole], [to, ACTIVE, true]]) {
        const m = rx(V, 'i').exec(c); if (!m || /^(?:in part|partly)/.test(m[1])) continue; const pre = c.slice(0, m.index), k = /^[ca]/i.test(m[0]) && L === to ? 'changes' : 'replaces'; if (!about(pre, true)) continue;
        const ids = left(m[1]), kind = L === to && had[k] && !line || pre.trim() && /^[a-z ]+:/i.test(m[0]) && !/:\s*$/.test(pre) && !key || (br ? DOUBT.test(c) : doubt(m[0])) ? 'near' : k === 'changes' ? 'changes' : mine && strict(V) && !/part/i.test(m[0]) ? 'replaces' : 'changes'; add(L, ids, kind, kind === 'near' ? 0 : line ? 3 : kind === 'replaces' ? 2 : 1);
      }
      const m = !rx(ACTIVE, 'i').test(c) && !rx(PASSIVE, 'i').test(c) && (rx(IN, 'i').exec(c) || rx(ABOUT, 'i').exec(c)); if (m && about(c.slice(0, m.index), true)) { const sureIn = rx(IN, 'i').test(c) && !line && !doubt(m[0]); add(to, left(m.at(-1)), sureIn ? 'changes' : 'near', sureIn ? 1 : 0); }
    }
  });
  // Said in full in one place and limited, or undone, in another: it still holds
  const whole = all.map(x => x.s).join('\n'), stays = id => rx(`\\b${id} (?:(?:still|now|again|otherwise) )?(?:holds|stands|stays|remains|applies)\\b|\\b(?:keeps?|kept) ${id}\\b|\\b${id} (?:was|is|has been) (?:later |then )?(?:revert|reject|withdrawn|undone|restored)`, 'i').test(whole);
  for (const L of [to, by]) for (const x of L) if (x[1] === 'replaces' && (stays(x[0]) || x[2] < 3 && L.some(y => y[0] === x[0] && y[1] !== 'replaces'))) { x[1] = 'changes'; x[2] = 1; }
  return { to, by };
}
// Who decided. The owner may have approved what an agent proposed, or left the details to one. Anyone else is shown by name, never taken for an agent
const BOTH = 'You, an agent on details', OWNER = /^(?:(?:the|our|by|both|jointly|decided by|product|project|repo) )*(?:owner|you|me|user|founder)(?![\w-]|['’]s (?!decision|call|choice|approval)| (?:of|research|feedback|team|group|tests?|stud(?:y|ies)|interviews?)\b)/i, OKD = /\b(?:approv|accept|agree|confirm|ratif|sign(?:ed)?[ -]off)/i, OKD_BY = /\b(?:approved|accepted|agreed|confirmed|ratified|signed off|approval) (?:by|from) (?:the )?(?:owner|you|me|user|founder)\b|\b(?:owner|user|founder)['’]s approval/i;
const AGENT = /^(?:(?:details?|rest|how)\b.*\b(?:by|to) )?(?:(?:the|an?|our|my|your|by|decided by|(?:the )?owner['’]s|coding|building|coordinating|reviewing|cloud|AI|Claude) )*(?:agents?|claude|codex|assistant|ai)(?![\w-]| (?:team|lead|help|group|engineer|manager)\b)/i, PERSON = /^(?:Claude|Ai|Agent|Assistant|Codex) (?!Code|Opus|Sonnet|Haiku|Fable|Agent)[A-Z][a-z]/, NAMED = /^[A-Z][a-z'’-]+(?: [A-Z][a-z'’-]+)?$/, NAY = /\b(?:reject|disagree|declin|object|veto|refus|oppos)/i, DID = /\b(?:decid|decision|chose|choice|pick)/i, HELPED = /\b(?:propos|suggest|recommend|draft|buil[dt]\b|implement|wrote|record|help)/i, ASKED = /^\S*(?: \S+)? (?:asked|requested|wanted|said|suggested|raised|told|informed|reviewed|was|is)\b/i;
const YET = /\b(?:not|never|no|without|may|might|can|could|will|would|should|must|if|until|unless|when|once|pending|awaiting|waiting|waits|needs?|before|to)\b|n['’]t\b/i;
function whoIn(who) {
  const C = who.split(/[()]/).flatMap((s, n) => s.split(/\s*(?:[;,:.|/&+—–]|\s-\s|\b(?:and|but|then|while|plus)\b)\s*|\s+(?=with\b)/i).filter(Boolean).map(t => t.trim()).filter(Boolean).map(t => ({ t: t.replace(/^with /i, ''), sub: n % 2 }))), all = C.map(({ t, sub }, n) => {
    const ok = OKD.test(t), sure = !NAY.test(t) && !YET.test(t.split(ok ? OKD : DID)[0]), is = re => sure && re.test(t) && (!sub || ok || DID.test(t) || t.replace(re, '') === '');
    return { n, ok, sure, owner: sure && OKD_BY.test(t) || is(OWNER), agent: !PERSON.test(t) && is(AGENT), t };
  }), A = all.filter(x => x.agent), O = all.filter(x => x.owner && !(A.length && ASKED.test(x.t)));
  const also = O.some(o => !(C[o.n].sub && !o.ok)) && all.find(x => !C[x.n].sub && !x.owner && !x.agent && NAMED.test(x.t)); if (also) return `You and ${also.t}`;
  if (O.length) return A.some(a => !HELPED.test(a.t) && !ASKED.test(a.t) && !O.some(o => o.ok && o.n > a.n)) ? BOTH : 'You';
  return all.find(x => !OWNER.test(x.t))?.agent && !all.some(x => x.ok && x.sure && !x.agent) ? 'An agent' : who.slice(0, 60);
}
/** Yours, also when an agent chose the details. */
export const yours = x => x.by === 'You' || x.by === BOTH || x.by.startsWith('You and ');
/** What one written entry says about itself. */
export function entry(c) {
  const status = statusIn(own(c.text)), id = (ID1.exec(c.title) || /^((?:D|DR|DEC|ADR)-\d+)(?!\w)/i.exec(c.file.split('/').at(-1)))?.[1].toUpperCase() || '', date = [c.title, ...['Date', 'Decided', 'Decided on'].map(k => field(c.text, k)), status === 'accepted' ? field(c.text, 'Status') : ''].map(x => DATE.exec(x)?.[1]).find(Boolean), who = field(c.text, 'Decided by') || field(c.text, 'By');
  const t = c.title.replace(/~~/g, '').replace(ID1, '').replace(/[([]?\b20\d\d-\d\d-\d\d\b[)\]]?/, '').replace(/^[\s:.,—–-]+|[\s:,—–-]+$/g, '') || c.title, d = t.split(' ').length > 3 ? '' : field(c.text, 'Decision') || plain(/^#+ Decision\s*\n+([^\n#]+)/im.exec(c.text)?.[1] || ''); // a title of a few words is only a subject
  return { ...c, id, say: d ? `${t}: ${d.split(/(?<=[.!?])\s/)[0]}` : t, at: date && Date.parse(date + 'T12:00') || 0, by: whoIn(who), off: /^(superseded|deprecated|rejected|reversed|replaced|withdrawn)$/.test(status) || rx(`(?:[([] *| [—–-] +)superseded(?: by ${REFS})?[)\\]]?\\s*$`, 'i').test(plain(c.title)) || /\[(?:deprecated|rejected|reversed|replaced|withdrawn)\]$/i.test(plain(c.title)) || /(?:\(| [—–-] )(?:DEPRECATED|REJECTED|REVERSED|REPLACED|WITHDRAWN)\)?$/.test(plain(c.title)), inert: !IN_FORCE.test(statusLine(own(c.text))[0]) };
}
/** Tie a product's entries to its use cases and to each other, both ways. An ID used twice points at neither. */
export function link(pid, choices, cases) {
  const ids = choices.map(c => c.id).filter((x, n, L) => x && L.filter(y => norm(y) === norm(x)).length === 1), at = new Map(choices.map((c, i) => [c.id, i])), pairs = new Map(), name = i => `choice:${pid}|${i}`;
  const put = (a, b, kind, sure) => { const k = a + '>' + b; if (a !== b && !(pairs.get(k)?.sure >= sure)) pairs.set(k, { a, b, kind, sure }); };
  const L = choices.map((c, i) => {
    const text = own(c.text), s = saysOf(c.title, text, ids, c.id), said = field(text, 'Use cases');
    for (const [id, k, n] of s.to) put(i, at.get(id), c.inert ? 'near' : k, c.inert ? 0 : n); for (const [id, k, n] of s.by) { const dead = choices[at.get(id)].inert; put(at.get(id), i, dead ? 'near' : k, dead ? 0 : n); }
    const off = c.off && !(s.by.length && s.by.every(([id]) => choices[at.get(id)].inert)); // replaced only by what was itself rejected, or is only proposed: it still holds
    return { ...c, off, uses: usesIn(said ? idsIn(said) : words(`${c.title}\n${text}`), cases), replaces: [], changes: [], replacedBy: [], changedBy: [], near: [] };
  });
  for (const { a, b, kind } of pairs.values()) if (kind === 'near') { if (pairs.get(b + '>' + a)?.kind !== 'near' && pairs.has(b + '>' + a)) continue; for (const [x, y] of [[a, b], [b, a]]) if (!L[x].near.includes(name(y))) L[x].near.push(name(y)); } else { L[a][kind].push(name(b)); L[b][kind === 'replaces' ? 'replacedBy' : 'changedBy'].push(name(a)); }
  return L;
}
/** A chat decision is an entry only when it plainly records it: the ID and then the entry's own words, or that it was written down or accepted. */
function records(text, c) {
  const m = rx(`^\\W*(?:(?:record|write down|add|log)\\w* )?${REF}\\s*(?:[:—–]|\\s-\\s|(?:is |was )?(?:accepted|approved|written down)\\W*$)(.*)$`, 'i').exec(text); if (!m || DOUBT.test(text)) return false;
  const W = t => (t.toLowerCase().match(/[a-z]{4,}/g) || []), has = new Set(W(`${c.title} ${c.text}`)), L = W(m[1]); return !m[1].trim() || L.length > 0 && L.filter(w => has.has(w)).length * 2 >= L.length;
}
/** Chat decisions beside the repo's. `ties`: the commits each exchange of a chat made. One that is the same as an entry says which, and the entry gets its chat. */
export function join(products, decisions, ties = new Map()) {
  const P = new Map(products.map(p => [p.id, { ...p, choices: (p.choices || []).map(c => ({ ...c, chats: [], replacedBy: [...c.replacedBy], changedBy: [...c.changedBy], near: [...c.near || []] })) }])), turn = d => d.id.slice(0, d.id.lastIndexOf('-')), size = new Map();
  const ids = new Map([...P.values()].map(p => [p.id, p.choices.map(c => c.id).filter((x, n, L) => x && L.indexOf(x) === L.lastIndexOf(x))]));
  for (const d of decisions) size.set(turn(d), (size.get(turn(d)) || 0) + 1);
  const L = decisions.map(d => {
    const p = P.get(d.p); if (!p) return d;
    const made = (ties.get(turn(d)) || []).flatMap(h => p.choices.filter(c => c.added?.h === h)), has = /[A-Z]+-\d|\b(ADR|Decision) #?\d/i.test(d.text), text = has ? words(d.text) : '', I = ids.get(p.id), names = has ? refs(text, I) : [], says = names.length ? saysOf('', d.text, I) : { to: [] }, at = id => p.choices.find(c => c.id === id), uses = has ? usesIn(text, p.useCases || []) : [];
    const one = d.state || says.to.length ? null : names.length ? names.length === 1 && records(text, at(names[0])) ? at(names[0]) : null : made.length === 1 && size.get(turn(d)) === 1 ? made[0] : null, item = c => `choice:${p.id}|${p.choices.indexOf(c)}`;
    if (d.chat) for (const c of new Set(one ? [one, ...made] : made)) if (!c.chats.some(x => x.id === d.chat)) c.chats.push({ id: d.chat, name: d.chatName, at: d.at });
    if (one) { one.by ||= d.by; if (!one.uses.length) one.uses = uses; return { ...d, same: item(one) }; }
    const x = { ...d, uses, replaces: [], changes: [], near: [] }, said = new Map(names.map(id => [id, 'near'])); if (!d.state) for (const [id, k] of says.to) if (k !== 'near' && said.get(id) !== 'replaces') said.set(id, k);
    for (const [id, k] of said) { x[k].push(item(at(id))); at(id)[{ replaces: 'replacedBy', changes: 'changedBy', near: 'near' }[k]].push('decision:' + d.id); }
    return x;
  });
  return { products: [...P.values()], decisions: L };
}

export const stillHolds = x => !x.off && !x.replacedBy.length;
/** Every decision once: what holds first, then newest first. */
export const listOf = s => [
  ...s.products.flatMap(p => (p.choices || []).map((c, i) => ({ item: `choice:${p.id}|${i}`, p: p.id, from: 'repo', id: c.id, say: c.say, by: c.by, at: c.at, file: c.file, off: c.off, uses: c.uses, chats: c.chats, replaces: c.replaces, changes: c.changes, replacedBy: c.replacedBy, changedBy: c.changedBy, near: c.near || [] }))),
  ...s.decisions.filter(d => !d.same).map(d => ({ item: 'decision:' + d.id, p: d.p, from: d.chat ? 'chat' : 'here', id: '', say: d.text, by: d.by, at: d.at, off: !!d.state, uses: d.uses || [], chats: d.chat ? [{ id: d.chat, name: d.chatName, at: d.at }] : [], replaces: d.replaces || [], changes: d.changes || [], replacedBy: [], changedBy: [], near: d.near || [] })),
].sort((a, b) => stillHolds(b) - stillHolds(a) || b.at - a.at || num(b) - num(a));
/** A use case's decisions: about all of it, then by requirement. */
export const byNeed = (L, c) => { const of = x => x.uses.find(u => u.id === c.id)?.needs || []; return [{ title: '', L: L.filter(x => !of(x).length) }, ...(c.needs || []).map(n => ({ title: `${n.id}${n.title ? ': ' + n.title : ''}`, L: L.filter(x => of(x).includes(n.id)) }))].filter(g => g.L.length); };
export const forCase = (L, p, c) => L.filter(x => x.p === p.id && x.uses.some(u => u.id === c.id));
/** The list in groups. What names no use case, or comes from no known session, is a group of its own, so nothing is left out. */
export function groupsOf(L, view, s) {
  const rest = (title, M) => M.length ? [{ title, L: M, parts: [{ title: '', L: M }] }] : [];
  if (view === 'use') return [...s.products.flatMap(p => (p.useCases || []).map(c => { const M = forCase(L, p, c); return { title: c.title, id: c.id, p: p.id, item: `case:${p.id}|${c.id}`, L: M, parts: byNeed(M, c) }; })).filter(g => g.L.length), ...rest('No use case named', L.filter(x => !x.uses.length))];
  const C = new Map(); for (const x of L) for (const c of x.chats) { const g = C.get(c.id) || { title: c.name || 'A chat without a name', item: 'chat:' + c.id, at: 0, L: [] }; g.at = Math.max(g.at, c.at); g.L.push(x); C.set(c.id, g); }
  return [...[...C.values()].sort((a, b) => b.at - a.at).map(g => ({ ...g, parts: [{ title: '', L: g.L }] })), ...rest('No session known', L.filter(x => !x.chats.length))];
}
