// History on disk: one JSON record per line, only ever added to.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const newId = () => Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex');
export const isId = s => typeof s === 'string' && /^[a-z0-9]{6,12}-[a-f0-9]{8}$/.test(s);

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
export const stamp = (d = new Date()) => ({ at: d.toISOString(), atLocal: fmt.format(d).replace(/\u202f/g, ' ') });

export function readLines(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const out = [];
  for (const l of text.split('\n')) { if (l.trim()) try { out.push(JSON.parse(l)); } catch { /* a torn line from a crash; skip it */ } }
  return out;
}
export function addLine(file, record) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let lead = '';
  try {
    const fd = fs.openSync(file, 'r');
    const { size } = fs.fstatSync(fd);
    if (size) { const b = Buffer.alloc(1); fs.readSync(fd, b, 0, 1, size - 1); if (b[0] !== 10) lead = '\n'; }
    fs.closeSync(fd);
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  fs.appendFileSync(file, lead + JSON.stringify(record) + '\n', { mode: 0o600, flush: true });
}
