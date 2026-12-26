// Before/after, by line and then by word.
function lcs(a, b) {
  const n = a.length, m = b.length, w = m + 1, t = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    t[i * w + j] = a[i] === b[j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { ops.push(['same', a[i]]); i++; j++; }
    else if (j >= m || (i < n && t[(i + 1) * w + j] >= t[i * w + j + 1])) ops.push(['out', a[i++]]);
    else ops.push(['in', b[j++]]);
  }
  return ops;
}
function compare(a, b) {
  let s = 0, e = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const am = a.slice(s, a.length - e), bm = b.slice(s, b.length - e);
  // Very large rewrites: skip the fine matching rather than stall the app.
  const mid = am.length * bm.length > 9e6 ? [...am.map(x => ['out', x]), ...bm.map(x => ['in', x])] : lcs(am, bm);
  return [...a.slice(0, s).map(x => ['same', x]), ...mid, ...a.slice(a.length - e).map(x => ['same', x])];
}
function pieces(ops, side) {
  const out = [];
  for (const [k, t] of ops) {
    if (k !== 'same' && k !== side) continue;
    const mark = k === side;
    if (out.length && out.at(-1).mark === mark) out.at(-1).t += t; else out.push({ t, mark });
  }
  return out;
}
const words = s => s.match(/\s+|[\p{L}\p{N}$]+|[^\s\p{L}\p{N}$]/gu) || [];

/** Each change: { line, removed, added (line counts), before: [{t, mark}], after: [{t, mark}] } where "mark" is the part that differs. */
export function changes(before, after) {
  const ops = compare(before.split('\n'), after.split('\n'));
  const out = []; let line = 1, i = 0;
  while (i < ops.length) {
    if (ops[i][0] === 'same') { line++; i++; continue; }
    const a = [], b = [], at = line;
    while (i < ops.length && ops[i][0] !== 'same') { if (ops[i][0] === 'out') { a.push(ops[i][1]); line++; } else b.push(ops[i][1]); i++; }
    const w = compare(words(a.join('\n')), words(b.join('\n')));
    out.push({ line: at, removed: a.length, added: b.length, before: pieces(w, 'out'), after: pieces(w, 'in') });
  }
  return out;
}
