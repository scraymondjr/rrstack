// A draft is Claude's suggested wording, checked and stored. Nothing reaches a project file until Apply.
import fs from 'node:fs';
import path from 'node:path';
import { CHECKLIST, Refused, writablePath, writeSwap, hash } from './files.mjs';
import { problemsIn, logFile } from './checklist.mjs';
import { addLine, isId, newId, stamp } from './store.mjs';
import { changes } from './diff.mjs';

const fileOf = (cfg, id) => { if (!isId(id)) throw new Refused('No such draft.', 404); return path.join(cfg.dataDir, 'drafts', id + '.json'); };
const save = (cfg, d) => { fs.mkdirSync(path.join(cfg.dataDir, 'drafts'), { recursive: true }); writeSwap(fileOf(cfg, d.id), JSON.stringify(d, null, 2)); };
export function load(cfg, id) {
  try { return JSON.parse(fs.readFileSync(fileOf(cfg, id), 'utf8')); } catch (e) { if (e instanceof Refused) throw e; throw new Refused('No such draft.', 404); }
}

function checkChecklist(text) {
  let c;
  try { c = JSON.parse(text); } catch { throw new Refused('The suggested change would break the checklist file.'); }
  const p = problemsIn(c);
  if (p.length) throw new Refused(`The suggested change would break the checklist file. ${p.join(' ')}`);
  if (c.boxes.some(b => b.state === 'passed')) throw new Refused('Only your click on Approve can pass a box, so that change was refused.');
}

export function create(cfg, edits) {
  if (!Array.isArray(edits) || !edits.length) throw new Refused('Claude described a change but did not say what to edit.');
  if (edits.length > 20) throw new Refused('That is too many edits for one draft.');
  const files = new Map();
  for (const e of edits) {
    const full = writablePath(cfg, e?.file);
    if (typeof e.old_text !== 'string' || typeof e.new_text !== 'string' || !e.old_text) throw new Refused(`The edit to ${e.file} is incomplete.`);
    // Keyed by real location so two names for one file can't produce two competing versions.
    if (!files.has(full)) { const before = fs.readFileSync(full, 'utf8'); files.set(full, { file: e.file, before, after: before }); }
    const f = files.get(full);
    const count = f.after.split(e.old_text).length - 1;
    if (count !== 1) throw new Refused(count ? `The words to replace appear ${count} times in ${e.file}, so it isn't clear which to change.` : `The words to replace aren't in ${e.file}.`);
    f.after = f.after.replace(e.old_text, () => e.new_text);
    if (f.after.length > 1_000_000) throw new Refused('That change is too large.');
  }
  const list = [...files.values()].filter(f => f.before !== f.after);
  if (!list.length) throw new Refused('The suggested change is the same as what is already there.');
  for (const f of list) if (f.file === CHECKLIST) checkChecklist(f.after);
  const d = { id: newId(), ...stamp(), status: 'open', files: list.map(f => ({ ...f, hash: hash(f.before), newHash: hash(f.after) })), ...(cfg.practice && { practice: true }) };
  save(cfg, d);
  return d;
}

export function apply(cfg, id, summary = '') {
  const d = load(cfg, id);
  if (d.status !== 'open') throw new Refused(`This draft was already ${d.status}.`, 409, 'closed');
  const targets = d.files.map(f => {
    const full = writablePath(cfg, f.file); // checked again now, not just when drafted
    if (hash(fs.readFileSync(full, 'utf8')) !== f.hash) {
      d.status = 'out of date'; save(cfg, d);
      throw new Refused(`${f.file} changed after this draft was made, so nothing was written. Ask again for a fresh draft.`, 409, 'changed');
    }
    if (hash(f.after) !== f.newHash) throw new Refused('This draft was altered after it was made, so nothing was written.', 409, 'changed');
    if (f.file === CHECKLIST) checkChecklist(f.after);
    return { full, f };
  });
  const done = [];
  try { for (const t of targets) { writeSwap(t.full, t.f.after); done.push(t); } }
  catch (e) {
    for (const t of done) writeSwap(t.full, t.f.before);
    throw new Refused(`The change could not be saved (${e.code || 'unknown reason'}), so it was put back as it was.`, 500);
  }
  d.status = 'applied'; d.closed = stamp(); save(cfg, d);
  addLine(logFile(cfg), { id: newId(), ...stamp(), kind: 'changed', draft: id, title: summary.slice(0, 200) || 'Change applied', files: d.files.map(f => f.file), via: 'click in the workbench', ...(cfg.practice && { practice: true }) });
  return d;
}

export function close(cfg, id, status) {
  const d = load(cfg, id);
  if (d.status !== 'open') throw new Refused(`This draft was already ${d.status}.`, 409, 'closed');
  d.status = status; d.closed = stamp(); save(cfg, d);
  return d;
}

export const forScreen = d => ({ id: d.id, status: d.status, closed: d.closed?.atLocal, files: d.files.map(f => ({ file: f.file, changes: changes(f.before, f.after) })) });
