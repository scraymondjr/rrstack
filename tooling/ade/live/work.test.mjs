// The page of one piece of agent work: its timeline, its choices and its old addresses. live.test.mjs runs these too.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeDrive, brief } from './drive.mjs';
import { makeOutside } from './outside.mjs';
import { makeServer } from './server.mjs';
import { makeWork as makePage } from './work.js';
import { blank, decidedIn, failedIn, group, makeWork, shell, stages, take } from './work.mjs';

const box = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ade-work-'))); test.after(() => fs.rmSync(box, { recursive: true, force: true }));
const T0 = Date.parse('2026-01-02T03:00:00Z'), copy = path.join(box, 'copies/stars'), chats = path.join(box, 'chats'), slug = d => d.replace(/[^A-Za-z0-9]/g, '-');
/** A made-up record: each step is [tool, input, output, more], a minute apart. */
const record = (steps, { task = '', cwd = copy } = {}) => {
  let t = T0; const L = [], put = (type, content, more = {}) => L.push(JSON.stringify({ type, timestamp: new Date(t).toISOString(), cwd, message: { content, ...(type === 'assistant' && { stop_reason: 'tool_use' }) }, ...more })); if (task) put('user', task);
  steps.forEach(([name, input, out = 'ok', bad], i) => { t += 50_000; put('assistant', [{ type: 'tool_use', id: 't' + i, name, input }]); t += 10_000; if (out !== null) put('user', [{ type: 'tool_result', tool_use_id: 't' + i, content: out, is_error: !!bad }]); }); return L;
};
const known = L => { const r = blank(); L.forEach(l => take(r, l)); return r; }, sh = (command, out, bad) => ['Bash', { command }, out, bad], edit = f => ['Edit', { file_path: `${copy}/${f}` }], titles = E => E.map(e => e.title ?? 'CHOICE ' + e.choice.what);
const product = { id: 'tea', name: 'Tea diary', dir: box, repoDir: box, repo: '', sub: '', milestones: [], useCases: [], prs: [], runPrs: {}, prStates: {}, choices: [] }, cfg = { root: box, chats, topicsDb: '', activeDays: 45, hide: [], names: {}, companies: {}, chatFolders: {}, cloudOwners: [], stepsADay: 3, leadStepsADay: 2, atOnce: 3, worker: 'cloud', harnesses: [], keepGoing: false, claude: '', chiefModel: 'sonnet' };
const run = (id, more = {}) => ({ id, p: 'tea', sid: 'tea#main', step: '', title: 'Stars', text: 't', task: 'Add stars', at: T0, by: 'You', agent: 'claude|opus', who: 'Claude Code', state: 'working', url: '', note: '', pr: 0, copy, ...more });
/** A place of its own with one or more pieces of work, and the steps of the first. */
const place = (name, { runs = [run('run1')], steps = null, open = [] } = {}) => {
  const data = path.join(box, name), at = path.join(chats, slug(copy)); fs.mkdirSync(data, { recursive: true }); fs.rmSync(at, { recursive: true, force: true }); if (steps) { fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, 'one.jsonl'), record(steps, { task: 'Hello.\n\nYour task: Stars' }).join('\n') + '\n'); }
  const sources = { state: async () => ({ products: [product], chats: open, decisions: [] }), forget() {} }, drive = { view: () => ({ runs }) }, conf = { ...cfg, data }; return { data, sources, file: path.join(at, 'one.jsonl'), W: makeWork(conf, { sources, drive }), conf, drive };
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

test('many steps become a few plain entries, and no choice disappears among them', () => {
  const steps = []; for (let i = 0; i < 22; i++) steps.push(['Read', { file_path: `${copy}/docs/d${i}.md` }]); for (let i = 0; i < 43; i++) steps.push(edit(`src/p${i}.js`)); steps.push(sh('npm test', '2 failed, 8 passed', true), edit('src/p1.js'), sh('npm test', '10 passed'));
  assert.deepEqual(titles(group(known(record(steps)).ev)), ['Read 22 documents', 'Changed 43 files', 'Ran the tests: 2 failed, then passed']);
  const mixed = []; for (let i = 0; i < 60; i++) mixed.push(['Read', { file_path: `${copy}/a${i}.js` }], ['Agent', { description: 'Look' }], edit(`b${i}.js`), sh('npm test', '1 passed')); const choices = Array.from({ length: 5 }, (_, i) => ({ at: T0 + (i * 40 + 20) * 6e4, what: 'C' + i }));
  const E = group(known(record(mixed)).ev, choices); assert.equal(mixed.length, 240); assert.ok(E.length <= 12, E.length + ' entries'); assert.deepEqual(E.filter(e => e.choice).map(e => e.choice.what), ['C0', 'C1', 'C2', 'C3', 'C4']); assert.deepEqual(E.map(e => e.at), E.map(e => e.at).toSorted((a, b) => a - b));
});
test('commands without a description still say what was read, changed and checked, and unsure ones are only counted', () => {
  const see = c => { const o = shell(c, '/w'); return [o.reads, o.writes, o.more, o.check]; };
  assert.deepEqual(see('cat a.md b.md | head -5 && sed -n 1,9p src/c.js; grep -n "x y.js" d.txt'), [['/w/a.md', '/w/b.md', '/w/src/c.js', '/w/d.txt'], [], 0, '']);
  assert.deepEqual(see('cd sub && cat <<EOF > n.js\ncat secret.txt\nEOF\nsed -i s/a/b/ m.js'), [[], ['/w/sub/n.js', '/w/sub/m.js'], 0, '']);
  assert.deepEqual(see('cat $FILE docs/*.md'), [[], [], 2, '']); assert.deepEqual(see('echo "cat a.md" > /dev/null'), [[], [], 0, '']); assert.equal(see('CI=1 timeout 60 npm run test:unit')[3], 'tests'); assert.equal(see('echo npm test')[3], ''); assert.equal(see('python3 bin/validate')[3], 'checks');
  const r = known(record([sh('cat AGENTS.md docs/plan.md'), sh('head -3 x.js'), sh('cat $F'), sh('npm test', null)])); assert.equal(r.now, 'Running the tests');
  assert.deepEqual(titles(group(r.ev)), ['Read at least 2 documents and 1 code file', 'Started the tests']);
});
test('a failure that was put right is one quiet line, and one that was not stays visible', () => {
  const [e] = group(known(record([['Read', { file_path: '/gone.md' }, 'No such file', true], ['Read', { file_path: `${copy}/a.md` }]])).ev); assert.deepEqual([e.title, e.quiet, e.bad], ['Read 1 document', '1 step failed at first, then worked', undefined]);
  const [c] = group(known(record([sh('npm test', 'Tests: 3 failed, 1 passed', true)])).ev); assert.deepEqual([c.title, c.bad], ['Ran the tests: 3 failed', true]);
  assert.deepEqual(['# pass 9\n# fail 0', '4 failed', 'all good', '12 passed in 3s', 'FAILED (failures=2)'].map(failedIn), [0, 4, null, 0, 2]);
});
test('the time in each stage leaves out the time it waited for someone', () => {
  const ev = known(record([['Read', { file_path: '/a.md' }], ['Read', { file_path: '/b.md' }], edit('a.js'), ['AskUserQuestion', {}], sh('npm test', '1 failed', true), edit('a.js'), sh('npm test', '3 passed')])).ev, s = stages(ev, ev.at(-1).e); assert.deepEqual([s.at, s.ms.map(x => Math.round(x / 6e4))], [2, [2, 2, 2, 0, 0]]);
});
test('a long record is read once, and then only what was added to it', async t => {
  const steps = []; for (let i = 0; i < 3000; i++) steps.push(['Read', { file_path: `${copy}/f${i}.js` }, 'x'.repeat(2000)]); const { W, file } = place('long', { steps }), size = fs.statSync(file).size; assert.ok(size > 6e6);
  let bytes = 0; const real = fs.readSync; fs.readSync = (...a) => { const n = real(...a); bytes += n; return n; }; t.after(() => { fs.readSync = real; });
  assert.match((await W.look('run:run1')).entries[0].title, /^Read 3000 files$/); assert.equal(bytes, size); await W.look('run:run1'); assert.equal(bytes, size);
  const more = record([sh('npm test', '4 passed')]).map(l => l.replaceAll('"t0"', '"late"').replaceAll('2026-01-02', '2026-01-05')).join('\n') + '\n'; fs.appendFileSync(file, more.slice(0, 90)); await W.look('run:run1'); fs.appendFileSync(file, more.slice(90)); // a line that is only half written waits for its end
  assert.equal((await W.look('run:run1')).entries.at(-1).title, 'Ran the tests: passed'); assert.equal(bytes, size + more.length);
});
test('a choice is kept with its work, with its length limited, and only by who it belongs to', async () => {
  const open = [{ id: 'own', name: 'Own', dir: copy, p: 'tea', state: 'Working' }, { id: 'other', name: 'Other', dir: '/elsewhere', p: 'tea', state: 'Working' }], { W, data, sources, conf, drive } = place('choices', { steps: [['Read', { file_path: `${copy}/docs/plan.md` }]], open, runs: [run('run1', { was: ['old1'] })] }), x = { what: 'Whole numbers', why: 'They do not round', instead_of: 'Decimals', based_on: ['docs/plan.md', 'https://example.com/a'] };
  const note = (chat, args) => makeOutside(conf, { sources, drive, work: W }).tools({ id: 'agent:1', name: 'N', chat }).note_choice[2](args);
  assert.equal(await note(open[0], x), 'Noted.'); await note(null, { ...x, what: 'B\u202e'.padEnd(900, 'b'), why: 'w'.repeat(900), run: 'old1' }); await note(open[1], { ...x, what: 'In a chat' });
  await assert.rejects(note(open[1], { ...x, run: 'run1' }), /another agent/); await assert.rejects(note(null, x), /could not tell/); await assert.rejects(note(null, { ...x, run: 'nope' }), /No such/); await assert.rejects(note(open[0], { ...x, why: ' \n' }), /why/); await assert.rejects(note(open[0], { ...x, based_on: [1] }), /list/);
  const w = await W.look('run:run1'), C = w.entries.filter(e => e.choice).map(e => e.choice); assert.equal(w.choices, 2); assert.deepEqual([C[0].what, C[0].why, C[0].instead], [x.what, x.why, x.instead_of]); assert.ok(C[1].what.length <= 160 && C[1].why.length <= 400 && !C[1].what.includes('\u202e'));
  assert.deepEqual(C[0].on.map(id => w.sources.flatMap(g => g.L).find(s => s.id === id).name), ['Plan', 'example.com/a']); assert.equal((await W.look('chat:other')).entries.at(-1).choice.what, 'In a chat'); assert.equal(fs.statSync(path.join(data, 'choices.json')).mode & 0o777, 0o600);
  assert.equal((await makeWork(conf, { sources, drive }).look('run:run1')).choices, 2); for (let i = 0; i < 38; i++) await note(open[0], x); await assert.rejects(note(open[0], x), /40/);
});
test('without noted choices, only what it wrote under that heading counts, and else it says there are none', async () => {
  const A = place('none', { steps: [['Read', { file_path: '/a.md' }]] }); assert.equal((await A.W.look('run:run1')).choices, 0);
  const B = place('done', { runs: [run('run1', { summary: '# What changed\n- Stars\n\n## What you decided\n- **Buttons**, not pictures\n- Keep old files\n\n## Checks\n- All pass' })] }), w = await B.W.look('run:run1'); assert.deepEqual(w.entries.map(e => [e.choice.what, e.choice.why, e.choice.last]), [['Buttons, not pictures', '', true], ['Keep old files', '', true]]);
  assert.deepEqual(decidedIn('I decided to stop.\n- One'), []);
});
test('an agent without a record shows its choices, and says that its steps are not available', async () => {
  const { W } = place('codex', { runs: [run('run1', { agent: 'codex|gpt', who: 'Codex', files: ' 4 files changed, 9 insertions(+)' })], steps: [['Read', { file_path: '/a.md' }]] }); await W.note(null, { what: 'One', why: 'Two', run: 'run1' }); const w = await W.look('run:run1');
  assert.match(w.why, /Codex keeps no record.*not available/); assert.deepEqual([w.steps, titles(w.entries), w.made.files, w.stages.length], [false, ['CHOICE One'], 4, 5]); assert.equal(await W.look('run:gone'), null);
});
test('words that came from elsewhere are not shown as the owner\'s, and refused steps do not count as done', () => {
  const at = '2026-01-02T03:04:05Z', say = (content, more) => JSON.stringify({ type: 'user', timestamp: at, message: { content }, ...more }), see = (...L) => { const r = known(L); return group(r.ev, [], { chat: true, signs: r.signs }); };
  assert.match(see(say('Make it blue', { origin: { kind: 'human' } }))[0].title, /^You wrote: “Make it blue”$/); assert.equal(see(say('Make it red', { origin: { kind: 'human' } }), say('Make it blue'))[0].title.includes('blue'), false);
  const [e] = group(known(record([['Edit', { file_path: '/a.js' }, 'The user doesn\'t want to proceed with this tool use.', true]])).ev); assert.match(e.quiet, /You said no to 1 step/); assert.doesNotMatch(e.title, /hanged/);
});
test('the page shows what an agent wrote as text, puts a question first, and marks what a choice was based on', async t => {
  const evil = '<img src=x onerror=alert(1)>', { W } = place('page', { steps: [['Read', { file_path: `${copy}/docs/${evil}.md` }], sh('npm test', '1 passed')] }); await W.note(null, { what: evil, why: evil, instead_of: evil, based_on: [evil, 'javascript:alert(1)'], run: 'run1' }); const got = await W.look('run:run1');
  const clicks = [], was = { document: globalThis.document, fetch: globalThis.fetch, setInterval: globalThis.setInterval, getSelection: globalThis.getSelection }, asked = []; t.after(() => Object.assign(globalThis, was));
  Object.assign(globalThis, { document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: (_, f) => clicks.push(f) }, fetch: async (u, o) => (asked.push([u, o.headers]), { ok: true, text: async () => JSON.stringify(got) }), setInterval() {}, getSelection: () => ({ isCollapsed: true }) });
  const r = run('run1', { state: 'asks', title: evil, note: evil, by: 'The lead', terminal: 't1' }), D = { drive: { runs: [r], sessions: [] }, chats: [{ id: 'c', dir: copy, question: 'Which one?', p: 'tea' }] }, page = makePage({ D: () => D, item: () => 'run:run1', token: () => 'tok', esc, many: (n, x) => `${n} ${x}s`, when: () => '3:00 am', low: s => s, pn: s => s, short: s => s, inline: esc, open: () => '', edit: () => '', askCard: L => `<div class="ask">${esc(L[0])}</div>`, ask1: c => c.question, keys: () => 'KEYS', later: () => false, draw() {}, RUN: { asks: 'Asks you', working: 'Working' }, NEEDS: ['asks'] });
  page.run(r); await new Promise(ok => setTimeout(ok)); let h = page.run(r); assert.deepEqual(asked, [['/api/work?item=run%3Arun1', { 'x-ade-token': 'tok' }]]);
  assert.ok(!h.includes('<img')); assert.ok(h.includes(esc(evil))); assert.ok(!/href="javascript/i.test(h)); assert.ok(h.indexOf('Which one?') < h.indexOf('<h1>')); assert.ok(!h.includes('KEYS')); assert.match(h, /Show its terminal/); assert.match(h, /Its choice/); assert.doesNotMatch(h, /class="wsrc lit/);
  const press = d => clicks[0]({ target: { closest: () => ({ dataset: d }) } }); press({ wpick: got.entries.find(e => e.choice).choice.id }); h = page.run(r); assert.equal(h.match(/class="wsrc lit/g).length, 2); press({ wterm: '' }); assert.match(page.run(r), /KEYS/);
});
test('an old address leads to the work after it was approved or tried again, and a proposal that cannot start stays', async () => {
  const data = path.join(box, 'moved'), bad = path.join(box, 'cloud-bad'), good = path.join(box, 'cloud-good'); fs.writeFileSync(good, '#!/bin/sh\necho https://claude.ai/code/session_x\n', { mode: 0o755 }); fs.writeFileSync(bad, '#!/bin/sh\nexit 1\n', { mode: 0o755 }); fs.mkdirSync(data);
  fs.writeFileSync(path.join(data, 'drive.json'), JSON.stringify({ own: {}, runs: [run('asked', { state: 'proposed', agent: 'cloud', copy: '', by: 'The lead' })] })); const p = { ...product, repo: 'me/tea' }; let there = true; const sources = { state: async () => ({ products: there ? [p] : [], chats: [], decisions: [] }), forget() {} }, conf = { ...cfg, data, cloudTask: bad, cloudOwners: ['me'] };
  let D = makeDrive(conf, sources); there = false; await assert.rejects(D.approve('asked'), /No such product/); there = true; assert.deepEqual(D.view([p]).runs.map(r => [r.id, r.state]), [['asked', 'proposed']]);
  await assert.rejects(D.approve('asked')); let r = D.view([p]).runs.at(-1); assert.deepEqual([r.state, r.was], ['failed', ['asked']]); const second = r.id;
  D = makeDrive({ ...conf, cloudTask: good }, sources); await D.again(second); r = D.view([p]).runs.at(-1); assert.deepEqual([r.state, r.was], ['working', [second, 'asked']]);
  const W = makeWork(conf, { sources, drive: D }); await W.note(null, { what: 'A', why: 'B', run: 'asked' }); assert.equal((await W.look('run:' + r.id)).choices, 1);
});
test('agents are told how to note a choice, and the timeline needs the page\'s token', async t => {
  assert.match(brief(product, { goal: 'G', limits: '' }, { title: 'Stars', text: 'Add' }, 'run1', true), /note_choice/);
  const s = makeServer({ ...cfg, data: path.join(box, 'served') }); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); t.after(() => s.close()); const u = `http://127.0.0.1:${s.address().port}`, { token } = await (await fetch(u + '/api/state')).json(), see = async h => (await fetch(u + '/api/work?item=run:x', { headers: h })).status;
  assert.deepEqual([await see({}), await see({ 'x-ade-token': 'x'.repeat(token.length) }), await see({ 'x-ade-token': token })], [403, 403, 404]);
});
