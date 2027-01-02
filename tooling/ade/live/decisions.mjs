// One list of what was decided, from the repo's own decision documents and from past chats. The server, the agents' tools and the page all use this.
// Two decisions are the same, or one replaces another, only where a record says so: an ID that exists in that product, or a commit. Never from similar words.
export const plain = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]{1,3}/g, '').replace(/\s+/g, ' ').trim();
const REF = '(?<![\\w-])(?:(?:D|DR|DEC|ADR)-\\d+|(?:ADR|Decision) #?\\d+)(?!\\w)', REFS = `((?:decisions? )?${REF}(?:(?:,? and|,| &) ${REF})*)`, LI = '[ \\t]*(?:[-*+][ \\t]+)?', rx = (...a) => new RegExp(...a);
const ID = rx(REF, 'gi'), ID1 = rx(`^\\W*(${REF})`, 'i'), DATE = /\b(20\d\d-\d\d-\d\d)\b/, THIS = '(?:(?:this|it)(?: decision| entry)?(?: is| was| has been)?(?: now)? )?', PART = '(partly |partially )?';
const BY = rx(`^${THIS}${PART}(?:superseded|replaced)( in part| partly| partially)? by:? ${REFS}`, 'i'), BY_PART = rx(`\\b(?:superseded|replaced)(?: in part)? by:? ${REFS}`, 'i'), DOES = `${PART}(supersedes|replaces|changes|amends):? (parts? of )?${REFS}`, DOES1 = rx(`^${THIS}${DOES}`, 'i'), THEN = rx(`^(?:,? and|,|;) ${DOES}`, 'i');
const MAYBE = /\b(not|never|will|would|may|might|could|if|until|unless|when)\b/i, SOME = /^(?:['’]s\b|,? (?:in part|partly|partially|only|for)\b)/i;
// Words that say a chat decision is about an entry without being that entry
const OTHER = /\b(supersed|replac|chang|amend|revers|drop|undo|instead|unlike|against|contrary|before|until|except|exten|depend|after|follow)/i;
const norm = id => id.toUpperCase().replace(/[ #-]+0*(?=\d)/, '-'), known = (id, L) => L.includes(id) ? id : L.find(x => norm(x) === norm(id)) || '', num = x => +/\d+/.exec(x.id || '')?.[0] || 0;
const refs = (s, ids) => [...new Set((s.match(ID) || []).map(x => known(x, ids)).filter(Boolean))];
/** The value of a line such as "- **Replaces:** D-7". */
export const field = (text, name) => { const m = rx(`(?:^${LI}|[ \\t])\\*\\*${name}:?\\*\\*:?[ \\t]*(.*?)(?=[ \\t]\\*\\*|$)|^${LI}${name}:[ \\t]*(.*)$`, 'im').exec(text); return m ? plain(m[1] ?? m[2]) : ''; };
export const statusIn = text => (/(?:^|\n)[\s#>*_-]*status[\s:*_]*(accepted|superseded|deprecated|rejected|reversed|replaced)\b(?! in part| partly| partially)/i.exec(text) || [])[1]?.toLowerCase() || '';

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
/** What a text says about other decisions: [ID, 'replaces' or 'changes', how sure]. `by`: what others do to this one. A line kept for it is surest, then a whole sentence, then a part. */
function saysOf(title, text, ids) {
  const to = [], by = [], own = k => { const v = rx(`^${REFS}`, 'i').exec(field(text, k)); if (v) for (const id of refs(v[1], ids)) to.push([id, k.toLowerCase(), 3]); return !!v; }, had = { replaces: own('Replaces'), changes: own('Changes') };
  let part = false, status = false; const lines = [{ t: plain(title).replace(ID1, ''), whole: true, bits: true }];
  for (const l of text.replace(/^\s*(```|~~~)[^]*?^\s*\1.*$/gm, '').replace(/(?:\n[ \t]*)?\n[ \t]+(?![-*+] |\d+[.)] |[ \t])/g, ' ').split('\n')) {
    const h = /^#+ +(.*)/.exec(l); if (h) { status = /^status/i.test(plain(h[1])); part = !status; continue; }
    const t = plain(l.replace(/^[\s>]*(?:(?:[-*+]|\d+[.)])\s)?\s*/, '')), named = /^(?:status|(?:superseded|replaced) by):/i.test(t); // "Status:" and "Replaced by:" speak for the whole entry, also as a bullet
    lines.push({ t: t.replace(/^status:\s*/i, ''), whole: named || status || !part && !/^[\s>]*([-*+]|\d+[.)])\s|^\s*\|/.test(l), bits: named || status });
  }
  for (const { t, whole, bits } of lines) for (const s of t.split(/(?<=[.;!?])\s+/)) {
    let hit = false; for (const b of (bits ? s.split(rx(`[(:](?! *${REF})|, (?!${REF})| [—–-] `, 'i')) : [s]).map(x => x.replace(/^[\s(]+/, ''))) {
      const m = BY.exec(b); if (m) { hit = true; for (const id of refs(m[3], ids)) by.push([id, whole && !m[1] && !m[2] ? 'replaces' : 'changes', whole && !m[1] && !m[2] ? 2 : 1]); }
      for (let d = DOES1.exec(b), rest = b; d; d = THEN.exec(rest)) { rest = rest.slice(d[0].length); const some = d[1] || d[3] || /^[ca]/i.test(d[2]) || SOME.test(rest), k = /^[ca]/i.test(d[2]) ? 'changes' : 'replaces'; if (!had[k]) for (const id of refs(d[4], ids)) to.push([id, some ? 'changes' : 'replaces', some ? 1 : 2]); }
    }
    const m = !hit && BY_PART.exec(s), before = m && s.slice(0, m.index); if (m && !refs(before, ids).length && !MAYBE.test(before)) for (const id of refs(m[1], ids)) by.push([id, 'changes', 1]);
  }
  return { to, by };
}
/** What one written entry says about itself. */
export function entry(c) {
  const id = (ID1.exec(c.title) || /^((?:D|DR|DEC|ADR)-\d+)(?!\w)/i.exec(c.file.split('/').at(-1)))?.[1].toUpperCase() || '', date = [c.title, ...['Date', 'Decided', 'Decided on'].map(k => field(c.text, k)), statusIn(c.text) === 'accepted' ? field(c.text, 'Status') : ''].map(x => DATE.exec(x)?.[1]).find(Boolean), who = field(c.text, 'Decided by') || field(c.text, 'By');
  const t = (ID1.test(c.title) ? c.title.replace(ID1, '') : c.title).replace(/[([]?\b20\d\d-\d\d-\d\d\b[)\]]?/, '').replace(/^[\s:.,—–-]+|[\s:,—–-]+$/g, '') || c.title, d = t.split(' ').length > 3 ? '' : field(c.text, 'Decision') || plain(/^#+ Decision\s*\n+([^\n#]+)/im.exec(c.text)?.[1] || ''); // a title of a few words is only a subject
  return { ...c, id, say: d ? `${t}: ${d.split(/(?<=[.!?])\s/)[0]}` : t, at: date && Date.parse(date + 'T12:00') || 0, by: /\b(agent|claude|codex|assistant|ai|lead)\b/i.test(who) ? 'An agent' : /\b(owner|you|me|user|founder)\b/i.test(who) ? 'You' : who.slice(0, 60), off: /^(superseded|deprecated|rejected|reversed|replaced)$/.test(statusIn(c.text)) };
}
/** Tie a product's entries to its use cases and to each other, both ways. An ID used twice points at neither. */
export function link(pid, choices, cases) {
  const ids = choices.map(c => c.id).filter((x, n, L) => x && L.filter(y => norm(y) === norm(x)).length === 1), at = new Map(choices.map((c, i) => [c.id, i])), pairs = new Map(), name = i => `choice:${pid}|${i}`;
  const put = (a, b, kind, sure) => { const k = a + '>' + b; if (a !== b && !(pairs.get(k)?.sure >= sure)) pairs.set(k, { a, b, kind, sure }); };
  const L = choices.map((c, i) => { const s = saysOf(c.title, c.text, ids), said = field(c.text, 'Use cases'); for (const [id, k, n] of s.to) put(i, at.get(id), k, n); for (const [id, k, n] of s.by) put(at.get(id), i, k, n); return { ...c, uses: usesIn(said || plain(`${c.title}\n${c.text}`), cases), replaces: [], changes: [], replacedBy: [], changedBy: [] }; });
  for (const { a, b, kind } of pairs.values()) { L[a][kind].push(name(b)); L[b][kind === 'replaces' ? 'replacedBy' : 'changedBy'].push(name(a)); }
  return L;
}
/** Chat decisions beside the repo's. `ties`: the commits each exchange of a chat made. One that is the same as an entry says which, and the entry gets its chat. */
export function join(products, decisions, ties = new Map()) {
  const P = new Map(products.map(p => [p.id, { ...p, choices: (p.choices || []).map(c => ({ ...c, chats: [], replacedBy: [...c.replacedBy], changedBy: [...c.changedBy] })) }])), turn = d => d.id.slice(0, d.id.lastIndexOf('-')), size = new Map();
  const ids = new Map([...P.values()].map(p => [p.id, p.choices.map(c => c.id).filter((x, n, L) => x && L.indexOf(x) === L.lastIndexOf(x))]));
  for (const d of decisions) size.set(turn(d), (size.get(turn(d)) || 0) + 1);
  const L = decisions.map(d => {
    const p = P.get(d.p); if (!p) return d;
    const made = (ties.get(turn(d)) || []).flatMap(h => p.choices.filter(c => c.added?.h === h)), has = /[A-Z]+-\d|\b(ADR|Decision) #?\d/i.test(d.text), I = ids.get(p.id), names = has ? refs(d.text, I) : [], says = names.length ? saysOf('', d.text, I) : { to: [] }, at = id => p.choices.find(c => c.id === id), uses = has ? usesIn(d.text, p.useCases || []) : [];
    const one = d.state || says.to.length ? null : names.length ? names.length === 1 && !OTHER.test(d.text) ? at(names[0]) : null : made.length === 1 && size.get(turn(d)) === 1 ? made[0] : null, item = c => `choice:${p.id}|${p.choices.indexOf(c)}`;
    if (d.chat) for (const c of new Set(one ? [one, ...made] : made)) if (!c.chats.some(x => x.id === d.chat)) c.chats.push({ id: d.chat, name: d.chatName, at: d.at });
    if (one) { one.by ||= d.by; if (!one.uses.length) one.uses = uses; return { ...d, same: item(one) }; }
    const x = { ...d, uses, replaces: [], changes: [] }; if (!d.state) for (const [id, k] of says.to) if (!x[k].includes(item(at(id)))) { x[k].push(item(at(id))); at(id)[k === 'replaces' ? 'replacedBy' : 'changedBy'].push('decision:' + d.id); }
    return x;
  });
  return { products: [...P.values()], decisions: L };
}

export const stillHolds = x => !x.off && !x.replacedBy.length;
/** Every decision once: what holds first, then newest first. */
export const listOf = s => [
  ...s.products.flatMap(p => (p.choices || []).map((c, i) => ({ item: `choice:${p.id}|${i}`, p: p.id, from: 'repo', id: c.id, say: c.say, by: c.by, at: c.at, file: c.file, off: c.off, uses: c.uses, chats: c.chats, replaces: c.replaces, changes: c.changes, replacedBy: c.replacedBy, changedBy: c.changedBy }))),
  ...s.decisions.filter(d => !d.same).map(d => ({ item: 'decision:' + d.id, p: d.p, from: d.chat ? 'chat' : 'here', id: '', say: d.text, by: d.by, at: d.at, off: !!d.state, uses: d.uses || [], chats: d.chat ? [{ id: d.chat, name: d.chatName, at: d.at }] : [], replaces: d.replaces || [], changes: d.changes || [], replacedBy: [], changedBy: [] })),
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
