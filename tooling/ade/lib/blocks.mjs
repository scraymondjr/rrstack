// Things Claude can show besides words: a choice, a comparison, a flow, or a preview.
// Everything is rebuilt here field by field from plain text, so nothing the page doesn't know about gets through.
// A block that breaks a rule is shown as plain lines of text; one with nothing readable in it is left out.
export const MAX_BLOCKS = 3;

// Loose on purpose: a slip in here should cost one block, not the whole reply. The real limits are below.
const text = description => ({ type: 'string', ...(description && { description }) });
const list = (properties, required, description) => ({ type: 'array', ...(description && { description }), items: { type: 'object', additionalProperties: false, required, properties } });
export const BLOCKS_SCHEMA = {
  type: 'array', description: 'Usually empty. See "Showing instead of telling".',
  items: {
    type: 'object', additionalProperties: false, required: ['type', 'title'],
    properties: {
      type: text('picker, table, flow or preview'),
      title: text('The question for a picker; otherwise a short title'),
      options: list({ label: text(), note: text('The tradeoff, in a few words'), recommended: { type: 'boolean' } }, ['label', 'note'], 'picker: 2 to 4'),
      columns: { type: 'array', items: text(), description: 'table: 2 to 5 headings' },
      rows: list({ cells: { type: 'array', items: text() }, recommended: { type: 'boolean' } }, ['cells'], 'table: 1 to 12, each with one cell per column'),
      steps: list({ who: text('Person or stage, with the time if known'), action: text(), outcome: text('What results, if worth saying'), branches: list({ if: text(), then: text() }, ['if', 'then'], 'Up to 3, only where the path splits') }, ['who', 'action'], 'flow: 2 to 12, in order'),
      look: text('preview: screens (tabs to click through), steps (open one at a time) or checklist'),
      items: list({ label: text(), lines: { type: 'array', items: text() }, button: text('screens only: a button that leads to the next screen') }, ['label', 'lines'], 'preview: 2 to 8'),
    },
  },
};

const INVISIBLE = /[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g; // could make text read differently from what it is
const tidy = s => s.toWellFormed().replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(INVISIBLE, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim();

class Bad extends Error {}
const need = ok => { if (!ok) throw new Bad(); };
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function str(v, max) { need(typeof v === 'string' && v.length <= max * 2); const s = tidy(v); need(s && s.length <= max); return s; }
const maybe = (v, max) => v === undefined || v === null || (typeof v === 'string' && v.length <= max * 2 && !tidy(v)) ? undefined : str(v, max);
function many(v, min, max, fn) { need(Array.isArray(v) && v.length >= min && v.length <= max); return v.map(fn); }
const objects = (v, min, max, fn) => many(v, min, max, x => { need(isObject(x)); return fn(x); });
const has = (key, value) => value === undefined ? {} : { [key]: value };
/** One recommendation is advice; two is noise, so then none is marked. */
const one = items => items.filter(x => x.recommended).length > 1 ? items.map(({ recommended, ...rest }) => rest) : items;
const star = x => x.recommended === true ? { recommended: true } : {};

const KINDS = {
  picker(b) {
    const options = one(objects(b.options, 2, 4, o => ({ label: str(o.label, 100), ...has('note', maybe(o.note, 260)), ...star(o) })));
    need(new Set(options.map(o => o.label.toLowerCase())).size === options.length); // a click must mean one thing
    return { title: str(b.title, 200), options };
  },
  table(b) {
    const columns = many(b.columns, 2, 5, c => str(c, 60));
    const rows = one(objects(b.rows, 1, 12, r => ({ cells: many(r.cells, columns.length, columns.length, c => maybe(c, 260) ?? ''), ...star(r) })));
    need(rows.every(r => r.cells.some(Boolean)));
    return { title: str(b.title, 200), columns, rows };
  },
  flow: b => ({
    title: str(b.title, 200),
    steps: objects(b.steps, 2, 12, s => ({
      who: str(s.who, 80), action: str(s.action, 300), ...has('outcome', maybe(s.outcome, 300)),
      ...(s.branches == null || s.branches.length === 0 ? {} : { branches: objects(s.branches, 1, 3, x => ({ if: str(x.if, 200), then: str(x.then, 200) })) }),
    })),
  }),
  preview(b) {
    need(['screens', 'steps', 'checklist'].includes(b.look));
    return {
      title: str(b.title, 200), look: b.look,
      items: objects(b.items, 2, 8, x => ({ label: str(x.label, 80), lines: many(x.lines ?? [], b.look === 'checklist' ? 0 : 1, 8, l => str(l, 300)), ...(b.look === 'screens' && has('button', maybe(x.button, 50))) })),
    };
  },
  text: b => ({ lines: many(b.lines, 1, 40, l => str(l, 400)) }), // what a broken block turns into
};

const READABLE = ['title', 'prompt', 'heading', 'name', 'who', 'label', 'action', 'text', 'body', 'content', 'description', 'note', 'outcome', 'if', 'then', 'branches', 'columns', 'rows', 'cells', 'options', 'steps', 'items', 'lines', 'button'];
/** The words in a broken block, one line per row, option or step. Bounded however large or deep the block is. */
function plain(block) {
  let budget = 400;
  const words = (v, depth) => {
    if (budget-- <= 0 || depth > 6) return [];
    if (typeof v === 'string') { const s = tidy(v.slice(0, 400)); return s ? [s] : []; }
    if (Array.isArray(v)) return v.slice(0, 40).flatMap(x => words(x, depth + 1));
    return isObject(v) ? READABLE.filter(k => Object.hasOwn(v, k)).flatMap(k => words(v[k], depth + 1)) : [];
  };
  const line = v => { const s = words(v, 1).join(' · '); return s.length > 400 ? s.slice(0, 399).toWellFormed() + '…' : s; };
  const top = isObject(block) ? READABLE.filter(k => Object.hasOwn(block, k)).flatMap(k => Array.isArray(block[k]) && k !== 'columns' ? block[k].slice(0, 40).map(line) : [line(block[k])]) : [line(block)];
  return top.filter(Boolean).slice(0, 40);
}

/** Whatever Claude sent -> { blocks: safe to show, dropped: how many had to be left out }. Never throws. */
export function checkBlocks(raw) {
  if (raw === undefined || raw === null) return { blocks: [], dropped: 0 };
  const all = Array.isArray(raw) ? raw : [raw], blocks = [];
  let dropped = Math.max(0, all.length - MAX_BLOCKS);
  for (const b of all.slice(0, MAX_BLOCKS)) {
    const kind = isObject(b) && typeof b.type === 'string' && Object.hasOwn(KINDS, b.type) ? b.type : null;
    try {
      need(kind && !(kind === 'picker' && blocks.some(x => x.type === 'picker'))); // one choice at a time
      blocks.push({ type: kind, ...KINDS[kind](b) });
    } catch (e) {
      if (!(e instanceof Bad)) console.error('odd block:', e.name);
      const lines = plain(b);
      if (lines.length) blocks.push({ type: 'text', lines }); else dropped++;
    }
  }
  return { blocks, dropped };
}
