// The rules for what Claude may show, on their own and through the running app.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, snapshot } from './helpers.mjs';
import { SAMPLES } from './samples.mjs';
import { checkBlocks } from '../lib/blocks.mjs';
import { SCHEMA } from '../lib/claude.mjs';
import { APP_DIR } from '../lib/config.mjs';

const good = Object.values(SAMPLES).map(s => s.blocks[0]);
const kinds = raw => checkBlocks(raw).blocks.map(b => b.type);
const copy = (b, change) => { const c = structuredClone(b); change(c); return c; };
const { picker, table, flow, preview, checklist } = Object.fromEntries(Object.entries(SAMPLES).map(([k, s]) => [k, s.blocks[0]]));

test('good blocks pass through unchanged, and checking twice changes nothing', () => {
  for (const b of good) { const r = checkBlocks([b]); assert.deepEqual(r, { blocks: [b], dropped: 0 }); assert.deepEqual(checkBlocks(r.blocks), r); }
  for (const none of [undefined, null, []]) assert.deepEqual(checkBlocks(none), { blocks: [], dropped: 0 });
});

test('malformed blocks become plain text with their words kept', () => {
  const bad = {
    'one option': copy(picker, b => b.options.length = 1), 'five options': copy(picker, b => b.options.push({ label: 'd' }, { label: 'e' })), 'no question': copy(picker, b => delete b.title),
    'two options that read the same': copy(picker, b => b.options[1].label = '20–100  DOORS'), 'label is a number': copy(picker, b => b.options[0].label = 5), 'note is an object': copy(picker, b => b.options[0].note = { a: 1 }), 'option is a string': copy(picker, b => b.options[0] = 'x'), 'options is an object': copy(picker, b => b.options = { 0: 'x' }),
    'short row': copy(table, b => b.rows[0].cells.pop()), 'long row': copy(table, b => b.rows[0].cells.push('x')), 'one column': copy(table, b => b.columns = ['a']), 'six columns': copy(table, b => b.columns.push('a', 'b')), 'no rows': copy(table, b => b.rows = []), '13 rows': copy(table, b => b.rows = Array(13).fill(b.rows[0])), 'cell is a list': copy(table, b => b.rows[0].cells[1] = ['x']), 'empty row': copy(table, b => b.rows[0].cells = ['', '', '', '']),
    'one step': copy(flow, b => b.steps.length = 1), '13 steps': copy(flow, b => b.steps = Array(13).fill(b.steps[0])), 'step with nobody': copy(flow, b => delete b.steps[0].who), 'four branches': copy(flow, b => b.steps[1].branches = Array(4).fill(b.steps[1].branches[0])), 'half a branch': copy(flow, b => delete b.steps[1].branches[0].then), 'branches is text': copy(flow, b => b.steps[1].branches = 'x'),
    'unknown look': copy(preview, b => b.look = 'html'), 'one item': copy(preview, b => b.items.length = 1), 'nine items': copy(preview, b => b.items = Array(9).fill(b.items[0])), 'empty screen': copy(preview, b => b.items[0].lines = []), 'button is a list': copy(preview, b => b.items[0].button = ['x']),
  };
  for (const [why, b] of Object.entries(bad)) {
    const { blocks, dropped } = checkBlocks([b]);
    assert.deepEqual([blocks.map(x => x.type), dropped], [['text'], 0], why);
    if (b.title) assert.equal(blocks[0].lines[0], b.title, why);
    assert.deepEqual(checkBlocks(blocks).blocks, blocks, why);
  }
  assert.deepEqual(checkBlocks([bad['short row']]).blocks[0].lines.slice(1, 3), ['Approach · A 60-door manager pays · Good · Not so good', 'Flat monthly · $199 a month · Same bill every month, easy to say yes to']);
});

test('unknown kinds become plain text, or are left out when there is nothing to read', () => {
  for (const type of ['chart', 'html', 'script', '__proto__', 'constructor', 'toString', 'PICKER', '', 5, null, undefined, ['picker']])
    assert.deepEqual(checkBlocks([{ type, title: 'Hello', html: '<b>x</b>', url: 'https://e.example', onclick: 'x()' }]), { blocks: [{ type: 'text', lines: ['Hello'] }], dropped: 0 }, String(type));
  assert.deepEqual(checkBlocks([{ type: 'chart' }, 7, null]), { blocks: [], dropped: 3 });
  assert.deepEqual(checkBlocks('just words').blocks, [{ type: 'text', lines: ['just words'] }]);
});

test('oversized blocks: too long, too many, too deep', () => {
  const long = 'x'.repeat(5000);
  for (const [b, set] of [[picker, b => b.title = long], [picker, b => b.options[0].label = long], [picker, b => b.options[0].note = long], [table, b => b.columns[0] = long], [table, b => b.rows[0].cells[0] = long], [flow, b => b.steps[0].who = long], [flow, b => b.steps[0].action = long], [flow, b => b.steps[0].outcome = long], [flow, b => b.steps[1].branches[0].if = long], [preview, b => b.items[0].label = long], [preview, b => b.items[0].lines[0] = long], [preview, b => b.items[0].button = long]]) {
    const { blocks: [r] } = checkBlocks([copy(b, set)]); assert.equal(r.type, 'text'); assert.ok(r.lines.length <= 40 && r.lines.every(l => l.length <= 400));
  }
  assert.deepEqual([kinds(Array(50).fill(flow)), checkBlocks(Array(50).fill(flow)).dropped], [['flow', 'flow', 'flow'], 47]);
  assert.deepEqual(kinds([picker, picker, flow]), ['picker', 'text', 'flow'], 'one choice at a time');
  let deep = 'x'; for (let i = 0; i < 5000; i++) deep = { items: [deep] };
  const wide = { type: 'x', items: Array(1000).fill({ items: Array(1000).fill({ lines: Array(100).fill('word') }) }) };
  const t = Date.now(); for (const b of [deep, wide, { type: 'table', rows: Array(1e6).fill('r') }, { type: 'picker', title: '**'.repeat(1e6) }]) assert.ok(checkBlocks([b]).blocks.every(r => r.type === 'text' && JSON.stringify(r).length < 20000));
  assert.ok(Date.now() - t < 1000, 'and it is quick about it');
});

test('only known fields survive, as plain single-line text', () => {
  const [p] = checkBlocks([copy(picker, b => { Object.assign(b, { style: 'x', onclick: 'x' }); Object.assign(b.options[0], { url: 'javascript:x', html: '<b>', label: ' **20**\n`doors`\u202e\u0000 ' }); })]).blocks;
  assert.deepEqual(Object.keys(p), ['type', 'title', 'options']); assert.deepEqual(Object.keys(p.options[0]), ['label', 'note', 'recommended']); assert.equal(p.options[0].label, '20 doors');
  assert.ok(!checkBlocks([copy(picker, b => b.options.forEach(o => (o.recommended = true)))]).blocks[0].options.some(o => o.recommended), 'two recommendations are none');
  assert.equal(checkBlocks([copy(picker, b => (b.options[0].recommended = 'yes'))]).blocks[0].options[0].recommended, undefined);
  assert.equal(checkBlocks([copy(table, b => (b.rows[0].cells[1] = ''))]).blocks[0].type, 'table', 'an empty cell is fine');
});

test('Claude is told about blocks, and the shape is closed everywhere', () => {
  const walk = s => { if (s.type === 'object') { assert.equal(s.additionalProperties, false); Object.values(s.properties).forEach(walk); } if (s.items) walk(s.items); };
  walk(SCHEMA); assert.ok(!SCHEMA.required.includes('blocks'));
});

test('in the app: blocks are kept with the conversation, sent back as context, and survive a restart', async t => {
  const a = await app(); const files = snapshot(a.project);
  const one = await a.show([picker, table, flow]); assert.deepEqual(one.last.blocks, [picker, table, flow]);
  const two = await a.show([preview, { type: 'chart', title: 'Odd one' }, checklist, flow], one.id);
  assert.deepEqual(two.last.blocks, [preview, { type: 'text', lines: ['Odd one'] }, checklist]); assert.equal(two.last.dropped, 1);
  assert.ok(a.calls().at(-1).prompt.includes('Shown with it: [{"type":"picker"'));
  assert.equal((await a.ask('and now?', one.id)).last.blocks, undefined);
  const before = await a.get('/api/thread?id=' + one.id); await a.stop();
  const b = await app({ dir: a.dir }); t.after(b.stop);
  assert.deepEqual(await b.get('/api/thread?id=' + one.id), before);
  assert.deepEqual(snapshot(a.project), files);
  // a history file edited by hand is checked again on the way out
  const f = path.join(b.cfg.dataDir, 'threads', one.id + '.jsonl'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"type":"flow"', '"type":"iframe"').replace('"options":[', '"options":[5,'));
  assert.deepEqual((await b.get('/api/thread?id=' + one.id)).messages[1].blocks.map(x => x.type), ['text', 'table', 'text']);
});

test('in the app: whatever comes back as blocks, the reply still arrives', async t => {
  const a = await app(); t.after(a.stop);
  for (const raw of ['x', 5, true, {}, [[]], [null], [{}], [[[['a']]]], [{ type: 'picker', options: null }], { type: 'flow', steps: 'x' }]) {
    const { last } = await a.show(raw); assert.equal(last.kind, 'answer', JSON.stringify(raw)); assert.equal(last.text, 'Here it is.');
  }
});

test('a pick becomes a message, and a draft from it still needs Apply', async t => {
  const a = await app(); t.after(a.stop); const start = snapshot(a.project);
  const { id } = await a.ask(SAMPLES.picker.ask);
  const { last } = await a.ask('Go with: 20–100 doors', id);
  assert.equal(last.kind, 'draft'); assert.deepEqual(snapshot(a.project), start); assert.equal(fs.existsSync(path.join(a.cfg.dataDir, 'log.jsonl')), false, 'a pick is not a decision');
  await a.post('/api/apply', { id: last.draft.id }); assert.match(a.read('checklist.json'), /20–100 doors, we handle/);
});

test('the page has no way to turn block text into HTML', () => {
  const js = fs.readFileSync(path.join(APP_DIR, 'public/app.js'), 'utf8');
  const part = js.slice(js.indexOf('things Claude can show'), js.indexOf('function message('));
  assert.ok(part.length > 1000); assert.doesNotMatch(part, /\bhtml\s*:|innerHTML|outerHTML|insertAdjacent|\bhref|\bsrc\b|style\s*:|document\.write|eval|Function\(/);
  assert.equal(js.match(/innerHTML/g).length, 1, 'only the one place that takes HTML made by the server');
});
