// Why each part of a diagram is there. Claude reads one diagram against what was decided and said, once, and again only when either changes.
// A reason is kept only if the words it quotes are really in the record it names. No record means no reason, and the page says so.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Diagram } from './diagram.js';
import { stillHolds } from './decisions.mjs';

const S = { type: 'string' }, arr = items => ({ type: 'array', items }), obj = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const WHY = obj({ parts: arr(obj({ part: { type: 'integer' }, why: S, sources: arr(obj({ record: S, quote: S })) })) }), HOURS = 36e5;
const flat = s => s.toLowerCase().replace(/[*_`#>|[\]]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim();

/** Everything on record that can hold a reason, each with the page that shows it. */
export function records(s, id) {
  const here = p => p === id || String(p || '').startsWith(id + '/'), P = s.products.filter(p => here(p.id));
  return [
    ...P.flatMap(p => (p.choices || []).map((c, i) => ({ item: `choice:${p.id}|${i}`, title: c.title, text: c.text.slice(0, 7000), at: c.at || 0, c })).filter(({ c }) => !c.replacedBy || stillHolds(c)).sort((a, b) => b.at - a.at).map(({ at, c, ...r }) => r)),
    ...P.filter(p => p.direction).map(p => ({ item: `view:${p.id}|direction|`, title: `${p.name}'s direction`, text: p.direction.parts.map(x => `${x.title}\n${x.text}`).join('\n\n').slice(0, 8000) })),
    ...s.decisions.filter(d => here(d.p) && !d.state).slice(0, 80).map(d => ({ item: 'decision:' + d.id, title: d.text, text: [d.text, ...(d.wanted || []), ...(d.result || [])].join('\n').slice(0, 900) })),
    ...s.topics.filter(t => here(t.p)).slice(0, 40).map(t => ({ item: 'topic:' + t.id, title: t.name, text: [t.outcome, ...t.threads.flatMap(h => [h.summary, ...h.points])].join('\n').slice(0, 2200) })),
  ].map((r, i) => ({ ...r, n: 'R' + (i + 1) }));
}
/** Keep only reasons whose quotes check out. */
export function checked(out, B, R) {
  const by = {};
  for (const x of out.parts) {
    const b = B[x.part - 1], seen = new Set(), L = x.sources.flatMap(q => { const r = R.find(y => y.n === q.record.trim().replace(/^\[|\]$/g, '')), words = flat(q.quote); return r && words.split(' ').length > 3 && flat(r.text).includes(words) && !seen.has(r.item) && seen.add(r.item) ? [{ item: r.item, title: r.title, quote: q.quote.replace(/[*`#]/g, '').trim().slice(0, 400) }] : []; });
    if (b && x.why.trim() && L.length && !by[b.id]) by[b.id] = { words: b.words.join(' / '), why: x.why.trim().slice(0, 600), sources: L.slice(0, 3) };
  }
  return by;
}
/** What still holds now: the part says the same, and a record of the same name still has the quoted words. Links follow a record that moved. */
export function holds(parts, B, R) {
  const L = Object.entries(parts || {}).filter(([id, x]) => B.some(b => b.id === id && b.words.join(' / ') === x.words)).map(([id, x]) => [id, { why: x.why, sources: x.sources.flatMap(q => { const r = R.find(y => y.title === q.title && flat(y.text).includes(flat(q.quote))); return r ? [{ ...q, item: r.item }] : []; }) }]);
  return Object.fromEntries(L.filter(([id, x]) => x.sources.length === parts[id].sources.length)); // a reason that rested on something now gone is not shown
}
export function makeWhy(cfg, sources, ask) {
  const file = path.join(cfg.data, 'why.json'), kept = {}, running = new Set();
  try { if (fs.existsSync(file)) Object.assign(kept, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { console.error(`Could not read the saved reasons, so they are looked for again: ${e.message}`); }
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(kept), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  return {
    /** The reasons for one listed diagram, and a start on finding them when they are missing or old. null: no such diagram. */
    async look(id, name) {
      const E = await sources.drawing(id, name); if (!E) return null;
      const s = await sources.state(), B = Diagram.boxes(E).slice(0, 80), R = records(s, id), key = id + '|' + name, k = kept[key];
      const hash = x => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex'), sign = hash([B, R.filter(r => !r.item.startsWith('topic:')).map(r => r.text)]), all = hash(R.map(r => r.text)), lost = Object.keys(k?.parts || {}).length > Object.keys(holds(k?.parts, B, R)).length;
      // Decisions and the drawing itself count at once or within 6 hours. New chats alone wait a day, since each search is a large request.
      const due = !k ? true : k.tries ? Date.now() > k.next : k.sign !== sign ? lost || Date.now() > k.at + 6 * HOURS : k.all !== all && Date.now() > k.at + 24 * HOURS;
      if (B.length && R.length && due && !running.size) { // one at a time, so the computer stays quick
        running.add(key); let room = 60_000; // a long log of decisions must not crowd out the rest, so only its newest are read
        ask(WHY, `Below are the parts of a diagram of ${s.products.find(p => p.id === id)?.name || s.companies[id]}, then what was decided and said about it.
For each part, say why it is there or why it was done this way: the reason, need, trade-off or rule behind it, in 1 or 2 short plain sentences. Do not say what the part does. The diagram already shows that.
Give 1 to 3 sources for each: the record's number, and a quote of 4 to 40 words copied from it exactly, which states the reason.
Leave out every part whose reason the records do not state. A guess is worse than nothing.\n\n# Parts\n${B.map((b, i) => `${i + 1}. ${b.words.join(' / ')}`).join('\n')}\n\n# Records\n${R.filter(r => !r.item.startsWith('choice:') || (room -= r.text.length) > 0).map(r => `[${r.n}] ${r.title}\n${r.text}`).join('\n\n')}`.slice(0, 160_000), undefined, cfg.chiefModel)
          .then(out => { kept[key] = { sign, all, at: Date.now(), parts: checked(out, B, R) }; }).catch(e => { console.error(`Could not look for reasons in ${key}: ${e.killed ? 'it took too long' : e.message.slice(-300)}`); const tries = (k?.tries || 0) + 1; kept[key] = { ...k, tries, next: Date.now() + Math.min(24, 4 ** (tries - 1) / 2) * HOURS }; })
          .finally(() => { running.delete(key); save(); }).catch(e => console.error(`Could not save the reasons: ${e.message}`));
      }
      return { looking: running.has(key), waiting: !k && running.size > 0 && !running.has(key), failed: !!kept[key]?.tries, parts: holds(kept[key]?.parts, B, R), records: R.length };
    },
  };
}
