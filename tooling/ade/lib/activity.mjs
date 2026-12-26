// The activity log: who did what, and why. Plain entries share log.jsonl with the decisions made in the app.
// Decisions keep their own record shape on disk and are only translated to an entry when read.
import { Refused } from './files.mjs';
import { loadChecklist, logFile } from './checklist.mjs';
import { addLine, readLines, newId, stamp } from './store.mjs';

const ACTORS = ['person', 'agent', 'rule'];
const LIMITS = { what: 1000, why: 4000, project: 200, 'actor name': 100, session: 300, commit: 300, file: 300 };
const MAX_FILES = 20;

function text(value, label) {
  if (value === undefined) return '';
  if (typeof value !== 'string') throw new Refused(`The ${label} should be text. Nothing was written.`);
  const s = value.trim();
  if (s.length > LIMITS[label]) throw new Refused(`The ${label} is too long: ${s.length} characters, and the limit is ${LIMITS[label]}. Nothing was written.`);
  return s;
}

/** Adds one plain entry. Only the fields named here are ever saved, so an entry can't be made to look like a decision. */
export function addEntry(cfg, { actor, name, what, why, project, session, commit, files = [], corrects }) {
  if (!ACTORS.includes(actor)) throw new Refused('Say who did it: person, agent or rule. Nothing was written.');
  what = text(what, 'what');
  if (!what) throw new Refused('Say what was done. Nothing was written.');
  name = text(name, 'actor name'); why = text(why, 'why'); session = text(session, 'session'); commit = text(commit, 'commit');
  if (files.length > MAX_FILES) throw new Refused(`An entry can link to ${MAX_FILES} files at most. Nothing was written.`);
  files = files.map(f => text(f, 'file')).filter(Boolean);
  let old;
  if (corrects !== undefined && !(old = entries(cfg).find(e => e.id === corrects))) throw new Refused('No entry has that ID. Nothing was written.', 404, 'missing');
  const rec = {
    id: newId(), ...stamp(), kind: 'entry', project: text(project, 'project') || old?.project || loadChecklist(cfg).project,
    actor: { type: actor, ...(name && { name }) }, what, why,
    links: { ...(session && { session }), ...(commit && { commit }), ...(files.length && { files }) },
    ...(old && { corrects: old.id }), via: 'command line', ...(cfg.practice && { practice: true }),
  };
  addLine(logFile(cfg), rec);
  return rec;
}

/** A decision or applied change from the app, in the entry shape. All of them were clicks by the person. */
function translate(r, project) {
  const words = r.words ? `: ${r.words}` : '';
  const what = { approved: `Approved ${r.title}${words}`, 'change asked': `Asked for a change to ${r.title}${words}`, undone: `Undid the decision on ${r.title}`, changed: `Applied a change: ${r.title}` }[r.kind] ?? `${r.kind}: ${r.title}`;
  return {
    id: r.id, at: r.at, atLocal: r.atLocal, kind: r.kind, project, actor: { type: 'person' }, what, why: r.note || '',
    links: r.files ? { files: r.files } : {}, ...(r.undoes && { undoes: r.undoes }), via: r.via, ...(r.practice && { practice: true }),
  };
}

const str = x => typeof x === 'string', maybe = x => x === undefined || str(x), list = x => x === undefined || (Array.isArray(x) && x.every(str));
const readable = r => [r?.id, r?.at, r?.atLocal, r?.kind].every(str) && (r.kind === 'entry'
  ? [r.what, r.why, r.project, r.actor?.type].every(str) && maybe(r.actor.name) && r.links && maybe(r.links.session) && maybe(r.links.commit) && list(r.links.files)
  : maybe(r.note) && list(r.files));

/** Every record in the log as an entry, oldest first. A hand-written record with missing or odd parts is skipped, like a torn line. */
function entries(cfg) {
  let project = ''; // the log stays readable while the checklist needs a fix
  try { ({ project } = loadChecklist(cfg)); } catch (e) { if (!(e instanceof Refused)) throw e; }
  const all = readLines(logFile(cfg)).filter(readable).map(r => (r.kind === 'entry' ? r : translate(r, project)));
  const fixes = Map.groupBy(all.filter(e => e.corrects), e => e.corrects);
  const undone = new Map(all.filter(e => e.kind === 'undone').map(e => [e.undoes, e.id]));
  return all.map(e => ({ ...e, ...(fixes.has(e.id) && { correctedBy: fixes.get(e.id).map(x => x.id) }), ...(undone.has(e.id) && { undoneBy: undone.get(e.id) }) }));
}

function day(value, label) {
  if (value === undefined) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(value) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== value) throw new Refused(`The "${label}" date should be a real date like 2026-01-31.`);
  return value;
}

/** Newest first. Dates are whole UTC days, and both ends count. */
export function searchEntries(cfg, { words = '', actor, name, project, from, to }) {
  if (actor !== undefined && !ACTORS.includes(actor)) throw new Refused('The actor should be person, agent or rule.');
  from = day(from, 'from'); to = day(to, 'to');
  if (from && to && from > to) throw new Refused('The "from" date is after the "to" date.');
  const low = s => s.toLowerCase(), all = entries(cfg);
  const has = e => low([e.what, e.why, e.links.session, e.links.commit, ...(e.links.files || [])].filter(Boolean).join('\n')).includes(low(words.trim()));
  const hits = new Set(all.filter(has).map(e => e.id));
  return all.filter(e =>
    // A wrong entry and its correction come together, even when only one of them has the words.
    (hits.has(e.id) || hits.has(e.corrects) || e.correctedBy?.some(id => hits.has(id)))
    && (!actor || e.actor.type === actor) && (!name || low(e.actor.name || '') === low(name))
    && (!project || low(e.project) === low(project))
    && (!from || e.at.slice(0, 10) >= from) && (!to || e.at.slice(0, 10) <= to)).reverse();
}
