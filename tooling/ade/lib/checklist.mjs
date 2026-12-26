// Works out what to show from two things: checklist.json (what agents say exists) and the decision log
// (what the person clicked). "Passed" comes only from the log. Nothing written in checklist.json can pass a box.
import fs from 'node:fs';
import path from 'node:path';
import { readFile, section, hash, Refused } from './files.mjs';
import { addLine, readLines, newId, stamp } from './store.mjs';

export const logFile = cfg => path.join(cfg.dataDir, 'log.jsonl');
const str = v => typeof v === 'string' && v.trim().length > 0;

/** Returns a list of plain-word problems; empty means the checklist is fine. */
export function problemsIn(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.boxes)) return ['It needs a "boxes" list.'];
  const p = [];
  if (!str(c.project)) p.push('It needs a "project" name.');
  if (c.boxes.length !== 9) p.push(`It should have 9 boxes, not ${c.boxes.length}.`);
  c.boxes.forEach((b, i) => {
    const w = `Box ${i + 1}`;
    if (!b || typeof b !== 'object') return p.push(`${w} is not filled in.`);
    if (b.id !== i + 1) p.push(`${w} should have id ${i + 1}.`);
    for (const k of ['name', 'test', 'exists']) if (!str(b[k])) p.push(`${w} needs "${k}".`);
    if (!['not started', 'drafted', 'passed'].includes(b.state)) p.push(`${w} has an unknown state: ${JSON.stringify(b.state)}.`);
    if (b.ask !== undefined && (!b.ask || !str(b.ask.question) || !str(b.ask.text))) p.push(`${w}'s "ask" needs a question and text.`);
    if (b.ask?.show && (!str(b.ask.show.file) || !str(b.ask.show.section))) p.push(`${w}'s "show" needs a file and section.`);
    if (b.sources !== undefined && !(Array.isArray(b.sources) && b.sources.every(s => s && str(s.file)))) p.push(`${w}'s "sources" should be a list of files.`);
  });
  if (c.alsoOpen !== undefined) {
    if (!Array.isArray(c.alsoOpen)) p.push('"alsoOpen" should be a list.');
    else c.alsoOpen.forEach(o => { if (!o || !str(o.id) || !str(o.title) || !str(o.text)) p.push('Each "alsoOpen" entry needs an id, title and text.'); });
  }
  return p;
}

export function loadChecklist(cfg) {
  let c;
  try { c = JSON.parse(fs.readFileSync(cfg.stateFile, 'utf8')); }
  catch (e) { throw new Refused(e.code === 'ENOENT' ? 'checklist.json is missing.' : `checklist.json could not be read: ${e.message}`, 500, 'checklist'); }
  const p = problemsIn(c);
  if (p.length) throw new Refused(`checklist.json needs a fix. ${p.join(' ')}`, 500, 'checklist');
  return c;
}

const squash = s => (s || '').replace(/\s+/g, ' ').trim();

/** Everything he is being asked to approve, plus a fingerprint so a yes covers exactly those words. */
function askOf(cfg, target, ask) {
  let shown = null, missing = null;
  if (ask.show) {
    try { shown = section(readFile(cfg, ask.show.file), ask.show.section); } catch { /* reported below */ }
    if (!shown) missing = `The part of ${ask.show.file} this needs could not be found.`;
  }
  return { question: ask.question, text: ask.text, show: ask.show || null, shown, missing, fingerprint: hash(JSON.stringify([target, squash(ask.question), squash(ask.text), squash(shown)])) };
}

export function view(cfg) {
  const c = loadChecklist(cfg);
  // Plain activity entries share this file. They decide nothing, and in `recent` they would push the latest decision out of Undo's reach.
  const log = readLines(logFile(cfg)).filter(r => r && r.kind !== 'entry');
  const undone = new Set(log.filter(r => r.kind === 'undone').map(r => r.undoes));
  const last = target => log.findLast(r => r.target === target && (r.kind === 'approved' || r.kind === 'change asked') && !undone.has(r.id));
  const notes = [];

  const boxes = c.boxes.map(b => {
    const target = `box-${b.id}`;
    const ask = b.ask ? askOf(cfg, target, b.ask) : null;
    const d = last(target);
    const same = !!d && !!ask && d.fingerprint === ask.fingerprint;
    if (b.state === 'passed' && !(d?.kind === 'approved' && same)) notes.push(`checklist.json says box ${b.id} passed, but you haven't approved it here, so it doesn't count.`);
    return {
      id: b.id, target, name: b.name, test: b.test, exists: b.exists, sources: b.sources || [], ask,
      state: d?.kind === 'approved' && same ? 'passed' : b.state === 'not started' ? 'not started' : 'drafted',
      last: d ? { id: d.id, kind: d.kind, note: d.note, atLocal: d.atLocal, same } : null,
    };
  });

  const current = boxes.find(b => b.state !== 'passed') || null;
  if (current?.state === 'drafted' && current.ask && !current.ask.missing && !(current.last?.same && current.last.kind === 'change asked')) current.state = 'waiting on you';

  const items = (c.alsoOpen || []).map(o => {
    const target = `item-${o.id}`;
    const ask = askOf(cfg, target, { question: o.title, text: `${o.text}\n${o.why || ''}` });
    const d = last(target);
    const same = d?.fingerprint === ask.fingerprint;
    return { ...o, target, fingerprint: ask.fingerprint, last: d ? { kind: d.kind, note: d.note, atLocal: d.atLocal, same } : null };
  }).filter(o => !(o.last?.kind === 'approved' && o.last.same));

  const decisions = log.filter(r => r.kind !== 'undone' && !undone.has(r.id));
  const lastDecision = decisions.findLast(r => r.kind === 'approved' || r.kind === 'change asked');
  const recent = log.filter(r => r.kind !== 'undone').slice(-6).reverse().map(({ shown, ...r }) => ({ ...r, undone: undone.has(r.id), canUndo: r.id === lastDecision?.id }));
  return { project: c.project, plan: c.plan, updated: c.updated, boxes, currentId: current?.id ?? null, items, recent, notes };
}

export function decide(cfg, { target, fingerprint, action, note }) {
  if (action !== 'approve' && action !== 'change') throw new Refused('Choose Approve or Change it.');
  note = typeof note === 'string' ? note.trim() : '';
  if (note.length > 4000) throw new Refused('That note is too long.');
  if (action === 'change' && !note) throw new Refused('Say what should change first.');
  const v = view(cfg);
  const box = v.boxes.find(b => b.target === target);
  const item = v.items.find(i => i.target === target);
  if (box && box.id !== v.currentId) throw new Refused(`Box ${box.id} isn't the open box right now.`, 409, 'not-open');
  if (box && (!box.ask || box.ask.missing || (box.state !== 'waiting on you' && !(box.last?.same && box.last.kind === 'change asked')))) throw new Refused(`Box ${box.id} isn't ready for a decision yet.`, 409, 'not-open');
  if (!box && !item) throw new Refused('That decision is no longer open.', 409, 'not-open');
  const now = box ? box.ask.fingerprint : item.fingerprint;
  if (fingerprint !== now) throw new Refused('The wording changed after you opened this page. Nothing was recorded. Read the new version and decide again.', 409, 'changed');
  const rec = {
    id: newId(), ...stamp(), kind: action === 'approve' ? 'approved' : 'change asked', target,
    title: box ? `Box ${box.id}: ${box.name}` : item.title,
    words: box ? box.ask.text : item.text, note, fingerprint: now, shown: box?.ask.shown || undefined,
    via: 'click in the workbench', ...(cfg.practice && { practice: true }),
  };
  addLine(logFile(cfg), rec);
  return rec;
}

export function undo(cfg, id) {
  const r = view(cfg).recent.find(x => x.id === id);
  if (!r || !r.canUndo) throw new Refused('Only your latest decision can be undone.', 409, 'not-open');
  addLine(logFile(cfg), { id: newId(), ...stamp(), kind: 'undone', undoes: id, title: r.title, via: 'click in the workbench', ...(cfg.practice && { practice: true }) });
}
