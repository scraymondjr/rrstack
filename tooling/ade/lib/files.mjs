// The only way the app touches project files. Names look like "docs/PLAYBOOK.md" or "checklist.json".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const CHECKLIST = 'checklist.json';
const READABLE = new Set(['.md', '.yaml', '.yml', '.json', '.txt']);
const WRITE_FOLDERS = ['docs', 'notes'];

export class Refused extends Error {
  constructor(message, status = 400, code = 'refused') { super(message); this.status = status; this.code = code; }
}
export const hash = s => crypto.createHash('sha256').update(s).digest('hex');

export function folders(cfg) {
  return {
    'docs': path.join(cfg.root, 'docs'),
    'notes': path.join(cfg.root, 'notes'),
    'plan': path.join(cfg.root, 'plan'),
    'product-model': cfg.modelDir,
  };
}
const inside = (child, parent) => child.startsWith(parent + path.sep);

function resolve(cfg, name, allowedFolders, extensions) {
  if (typeof name !== 'string' || !name || name.length > 300 || /[\0\\]/.test(name)) throw new Refused('That is not a file name the app can use.');
  if (name === CHECKLIST) {
    if (!fs.existsSync(cfg.stateFile)) throw new Refused('The checklist file is missing.', 404, 'missing');
    // The checklist itself must be a plain file, not a link to somewhere else.
    if (!fs.lstatSync(cfg.stateFile).isFile()) throw new Refused('The checklist is not a plain file.');
    return cfg.stateFile;
  }
  if (path.isAbsolute(name)) throw new Refused('Full paths are not allowed.');
  const parts = name.split('/');
  if (parts.some(p => p === '..' || p === '.' || p === '' || p.startsWith('.'))) throw new Refused('That path is not allowed.');
  const base = folders(cfg)[parts[0]];
  if (!base || !allowedFolders.includes(parts[0])) throw new Refused(`Files in "${parts[0]}" are off limits here.`);
  if (parts.length < 2) throw new Refused('That is a folder, not a file.');
  if (!extensions.has(path.extname(name).toLowerCase())) throw new Refused('That kind of file is off limits here.');
  const full = path.join(base, ...parts.slice(1));
  let real, realBase;
  try { real = fs.realpathSync(full); realBase = fs.realpathSync(base); } catch { throw new Refused(`There is no file called ${name}.`, 404, 'missing'); }
  if (!inside(real, realBase)) throw new Refused('That file points outside the project.');
  if (!extensions.has(path.extname(real).toLowerCase())) throw new Refused('That kind of file is off limits here.');
  if (!fs.statSync(real).isFile()) throw new Refused('That is not a plain file.');
  return real;
}

export const readablePath = (cfg, name) => resolve(cfg, name, Object.keys(folders(cfg)), READABLE);
export const writablePath = (cfg, name) => resolve(cfg, name, WRITE_FOLDERS, new Set(['.md']));
export const readFile = (cfg, name) => fs.readFileSync(readablePath(cfg, name), 'utf8');

/** Full path on disk -> the short name used in the app, or null if it is not a project file. */
export function shortName(cfg, full) {
  if (full === cfg.stateFile) return CHECKLIST;
  for (const [name, dir] of Object.entries(folders(cfg))) {
    if (full === dir) return name;
    if (inside(full, dir)) return name + '/' + path.relative(dir, full);
  }
  return null;
}

/** Write next to the target, then swap, so a crash never leaves half a file. */
export function writeSwap(full, text) {
  const tmp = path.join(path.dirname(full), `.workbench-${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`);
  try {
    fs.writeFileSync(tmp, text, { mode: 0o600, flag: 'wx' });
    if (fs.existsSync(full)) fs.chmodSync(tmp, fs.statSync(full).mode & 0o777); // keep the file's own permissions
    fs.renameSync(tmp, full);
  } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}

/** The part of a markdown file under one heading, up to the next heading of the same or higher level. */
export function section(md, heading) {
  const lines = md.split('\n');
  let start = -1, level = 0, fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) fence = !fence;
    const m = !fence && lines[i].match(/^(#{1,6})\s+(.*?)\s*#*$/);
    if (!m) continue;
    if (start < 0) { if (m[2] === heading) { start = i + 1; level = m[1].length; } }
    else if (m[1].length <= level) return lines.slice(start, i).join('\n').trim();
  }
  return start < 0 ? null : lines.slice(start).join('\n').trim();
}
