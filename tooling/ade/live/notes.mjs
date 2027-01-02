// Choices an agent says it made, with its reasons. Session records rarely hold a reason, so the agent writes it down when it chooses.
// They are an agent's words: kept short, shown as the agent's, and never counted as the owner's decisions.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const S = description => ({ type: 'string', description }), MOST = 40, ITEMS = 300;
const cut = (s, n) => { const t = String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\s]+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
export const NOTE = ['Note a real choice you just made, so the owner sees what you chose and why without reading your text. Call it once, when you pick one option over another that would also have worked. Not for steps, progress or things you had to do.', {
  type: 'object', additionalProperties: false, required: ['what', 'why'],
  properties: { what: S('What you chose, in under 15 plain words'), why: S('The reason, in one plain sentence'), instead_of: S('What you turned down, if anything'), based_on: { type: 'array', items: { type: 'string' }, description: 'What it rests on: file paths, decision IDs or web addresses' } },
}];

export function makeNotes(cfg) {
  const file = path.join(cfg.data, 'choices.json'), all = new Map(fs.existsSync(file) ? Object.entries(JSON.parse(fs.readFileSync(file, 'utf8'))) : []); // what it belongs to, such as run:<id> or chat:<id>, newest last
  return {
    of: key => all.get(key) || [],
    add(key, a) {
      if (!a || typeof a !== 'object' || [a.what, a.why].some(x => typeof x !== 'string' || !cut(x, 9)) || a.instead_of !== undefined && typeof a.instead_of !== 'string') throw new Error('Give what you chose and why, as texts.');
      if (a.based_on !== undefined && (!Array.isArray(a.based_on) || a.based_on.some(x => typeof x !== 'string'))) throw new Error('based_on must be a list of texts.');
      const n = { id: crypto.randomBytes(4).toString('hex'), at: Date.now(), what: cut(a.what, 200), why: cut(a.why, 400), instead: cut(a.instead_of, 200), on: (a.based_on || []).map(x => cut(x, 300)).filter(Boolean).slice(0, 8) }, L = (all.get(key) || []).filter(x => x.what !== n.what);
      if (L.length >= MOST) throw new Error(`It already has ${MOST} choices. Note only the ones the owner would want to know.`);
      all.delete(key); all.set(key, [...L, n]); for (const k of [...all.keys()].slice(0, -ITEMS)) all.delete(k);
      fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 }); fs.writeFileSync(file + '.new', JSON.stringify(Object.fromEntries(all)), { mode: 0o600 }); fs.renameSync(file + '.new', file); return `Noted: ${n.what}`;
    },
  };
}
/** What an agent's closing note says it decided, a point at a time. Empty when it has no such part. */
export function decidedIn(text) {
  const plain = l => l.replace(/[*_`#]/g, '').trim(), L = String(text || '').split('\n'), HEAD = /^(?:what (?:i|it|we|you) (?:decided|chose)|(?:my |key )?(?:decisions?|choices?)(?: made)?|(?:i )?decided)\s*(?::\s*(.*))?$/i, head = l => /^\s*#/.test(l) || /^\s*\*\*[^*]+\*\*:?\s*$/.test(l) || /^(?:what|how|checks?|checked|changes?|changed|tests?|tested|next|risks?|limits?)\b[^.:]{0,40}(?::|$)/i.test(plain(l));
  const i = L.findIndex(l => HEAD.test(plain(l))); if (i < 0) return []; const rest = L.slice(i + 1), end = rest.findIndex(head);
  return [HEAD.exec(plain(L[i]))[1] || '', ...(end < 0 ? rest : rest.slice(0, end))].map(l => cut(plain(l).replace(/^(?:[-•]|\d+[.)])\s+/, ''), 300)).filter(Boolean).slice(0, 12);
}
