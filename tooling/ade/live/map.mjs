// How sessions, threads and topics connect, for finding your way and for seeing what an answer was based on.
// Every line comes from a record: a topic's chat, the tools an answer used, a message one agent sent another. Nothing here is a guess.
const DAY = 864e5, cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const said = s => { try { return JSON.parse(s) || {}; } catch { return {}; } };

/** The product a thread belongs to, from the thing it is about. */
export function productOf(item, s, guides = [], runs = []) {
  const n = String(item || '').indexOf(':'), k = n > 0 ? item.slice(0, n) : '', id = k ? item.slice(n + 1) : ''; const p = !k ? '' : k === 'guide' ? guides.find(g => g.id === id)?.p : ['chat', 'past'].includes(k) ? (s.chats.find(c => c.id === id.split('|')[0]) || s.topics.find(t => t.chat === id.split('|')[0]))?.p : k === 'run' ? runs.find(r => r.id === id)?.p : id.includes('|') ? id.slice(0, id.indexOf('|')) : [...s.topics, ...s.decisions].find(x => x.id === id)?.p;
  return p || '';
}

/** s: the state, with topics. threads: [{ id, by, title, about, p, item, turns: [{ at, ask, busy, trace, actions, changes }], memory }]. know: subjects by product. */
export function connect({ s, threads, talks = [], runs = [], know = {}, trace = () => null }, only = '', days = 3) {
  const from = s.now - days * DAY, here = p => !only || p === only || String(p || '').startsWith(only + '/'), N = new Map(), links = new Map(), name = id => s.products.find(p => p.id === id)?.name || s.companies[id] || '';
  const link = (a, b, kind, n = 1) => { if (a === b) return; const k = [a, b, kind].join(' '), x = links.get(k); if (x) x.n += n; else links.set(k, { from: a, to: b, kind, n }); };
  const product = id => { if (!name(id)) return ''; const k = 'p:' + id; if (!N.has(k)) N.set(k, { id: k, kind: 'product', p: id, title: name(id) }); return k; };
  const chat = id => { const c = s.chats.find(x => x.id === id), k = 'c:' + id; if (c && !N.has(k)) { N.set(k, { id: k, kind: 'chat', p: c.p, title: c.name, at: c.at, state: c.state, open: 'chat:' + id, topics: [], notes: [] }); const p = product(c.p); if (p) link(p, k, 'in'); } return N.has(k) ? k : ''; };

  const mine = new Map(threads.filter(t => t.memory).map(t => [t.memory, t]));
  for (const t of threads) {
    const last = t.turns.at(-1); if (last.at < from) continue; const steps = t.turns.map(q => ({ q, T: q.trace ? trace(q.trace) : null })), reads = steps.flatMap(x => x.T?.steps || []).map(x => ({ tool: x.tool, a: said(x.asked) }));
    const touched = [t.p, ...reads.filter(r => r.tool === 'read_product').map(r => r.a.product), ...t.turns.flatMap(q => q.actions || []).map(a => a.product)]; if (only && !touched.some(here) && !reads.some(r => r.tool === 'read_chat' && here(s.chats.find(c => c.id === r.a.chat)?.p))) continue;
    const k = 't:' + t.id; N.set(k, { id: k, kind: 'thread', by: t.by, p: t.p, title: cut(t.title, 90), about: t.about, at: last.at, state: last.busy ? 'Answering' : '', open: 'thread:' + t.id, memory: t.memory || '', topics: [], notes: [],
      turns: steps.map(({ q, T }) => ({ at: q.at, ask: cut(q.ask, 120), trace: q.trace || '', ms: T?.ms || 0, read: T?.read || 0, looked: (T?.steps || []).map(x => { const a = said(x.asked); return { tool: x.tool, what: cut(x.tool === 'read_product' ? name(a.product) : x.tool === 'read_chat' ? s.chats.find(c => c.id === a.chat)?.name || 'a closed chat' : a.words || a.query || a.url || '', 60), failed: !!x.failed }; }), changed: (q.changes || []).length, made: (q.actions || []).map(a => ({ kind: a.kind, title: cut(a.title, 60), state: a.state })) })) });
    if (t.p) { const p = product(t.p); if (p) link(p, k, 'in'); }
    if (t.item?.startsWith('chat:')) { const c = chat(t.item.slice(5)); if (c) link(k, c, 'about'); }
    for (const r of reads) { const to = r.tool === 'read_product' ? product(r.a.product) : r.tool === 'read_chat' ? chat(r.a.chat) : ''; if (to) link(k, to, 'read'); }
    for (const a of t.turns.flatMap(q => q.actions || [])) { const to = a.kind === 'reply' ? chat(a.chat) : product(a.product); if (to) link(k, to, a.state === 'sent' ? 'wrote' : 'drafted'); }
  }
  for (const c of s.chats) if (here(c.p) && (c.at >= from || c.state === 'Working')) chat(c.id);
  for (const t of talks) if (t.at >= from && (N.has('c:' + t.from) || N.has('c:' + t.to))) { const a = chat(t.from), b = chat(t.to); if (a && b) link(a, b, 'wrote'); }
  for (const r of runs) if (here(r.p) && r.at >= from) { const k = 'r:' + r.id; N.set(k, { id: k, kind: 'cloud', p: r.p, title: cut(r.name, 90), at: r.at, url: r.url || '', topics: [], notes: [] }); const p = product(r.p); if (p) link(p, k, 'in'); }

  const subject = t => { for (const id of new Set([t.p, ''])) { const x = know['know:' + id]?.subjects.find(x => x.topics.includes(t.id)); if (x) return [id, x.name]; } return [t.p, 'Not sorted yet']; };
  for (const t of s.topics) {
    const T = mine.get(t.chat), k = T ? 't:' + T.id : 'c:' + t.chat; if (!N.has(k)) { if (T || t.at < from || !here(t.p)) continue; N.set(k, { id: k, kind: 'closed', p: t.p, title: t.chatName || 'A past chat', at: t.at, open: 'chat:' + t.chat, topics: [], notes: [] }); const p = product(t.p); if (p) link(p, k, 'in'); }
    if (t.at < from) continue; const x = N.get(k); x.topics.push({ id: t.id, name: t.name, outcome: cut(t.outcome, 160) });
    const [p, name] = subject(t), o = `o:${p}|${name}`; if (!N.has(o)) N.set(o, { id: o, kind: 'topic', p, title: name, at: t.at, topics: [] }); N.get(o).topics.push({ id: t.id, name: t.name, outcome: cut(t.outcome, 160) }); link(k, o, 'covered');
  }
  // The newest sessions first, and never more than can be read
  const S = [...N.values()].filter(x => !['product', 'topic'].includes(x.kind)).sort((a, b) => b.at - a.at), keep = new Set(S.slice(0, 60).map(x => x.id)); for (const x of S.slice(60)) N.delete(x.id);
  let L = [...links.values()].filter(l => N.has(l.from) && N.has(l.to)); const used = new Set(L.flatMap(l => [l.from, l.to])); for (const x of [...N.values()]) if (!used.has(x.id) && !keep.has(x.id)) N.delete(x.id);
  return { days, only, nodes: [...N.values()], links: L, more: Math.max(0, S.length - 60) };
}
