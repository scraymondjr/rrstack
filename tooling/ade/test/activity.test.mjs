import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { app } from './helpers.mjs';
import { APP_DIR } from '../lib/config.mjs';

const logOf = a => path.join(a.cfg.dataDir, 'log.jsonl');
const bytes = a => fs.readFileSync(logOf(a), 'utf8');
/** Runs the real command against this app's own folders. */
const log = (a, ...args) => spawnSync(process.execPath, [path.join(APP_DIR, 'log.mjs'), ...args], { encoding: 'utf8', maxBuffer: 50_000_000, env: { ...process.env, ADE_PROJECT_ROOT: a.cfg.root, ADE_STATE: a.cfg.stateFile, ADE_DATA: a.cfg.dataDir } });
const ok = (a, ...args) => { const r = log(a, ...args, '--json'); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
const refused = (a, why, ...args) => { const r = log(a, ...args); assert.equal(r.status, 1, args.join(' ')); assert.match(r.stderr, why); assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace'); };
const decide = async (a, action, note) => { const s = await a.get('/api/state'), b = s.boxes.find(x => x.id === s.currentId); return (await a.post('/api/decide', { target: b.target, fingerprint: b.ask.fingerprint, action, note })).json; };

test('one search finds the person\'s entry and the agent\'s, and filters narrow it', async t => {
  const a = await app(); t.after(a.stop);
  const mine = ok(a, 'add', '--actor', 'person', '--what', 'Moved the invoice job to nights', '--why', 'It slowed the site');
  const theirs = ok(a, 'add', '--actor', 'agent', '--name', 'reviewer', '--what', 'Checked the INVOICE totals', '--project', 'Other', '--session', 's-1', '--commit', 'abc123', '--file', 'docs/a.md', '--file', 'docs/b.md');
  assert.equal(mine.project, (await a.get('/api/state')).project); assert.equal(mine.via, 'command line'); assert.equal(mine.practice, true);
  assert.deepEqual(theirs.links, { session: 's-1', commit: 'abc123', files: ['docs/a.md', 'docs/b.md'] });
  assert.deepEqual(ok(a, 'search', 'invoice').map(e => e.actor), [{ type: 'agent', name: 'reviewer' }, { type: 'person' }]);
  const screen = log(a, 'search', 'invoice').stdout; assert.match(screen, / person .*\n {2}Moved the invoice/); assert.match(screen, / agent \(reviewer\) .*\n {2}Checked the INVOICE/);
  const ids = (...args) => ok(a, 'search', ...args).map(e => e.id), today = mine.at.slice(0, 10);
  assert.deepEqual(ids('invoice', '--actor', 'person'), [mine.id]); assert.deepEqual(ids('--name', 'Reviewer'), [theirs.id]); assert.deepEqual(ids('--project', 'other'), [theirs.id]);
  assert.deepEqual(ids('slowed the site'), [mine.id]); assert.deepEqual(ids('nowhere'), []);
  assert.deepEqual(ids('--from', today, '--to', theirs.at.slice(0, 10)), [theirs.id, mine.id]); assert.deepEqual(ids('--to', '2020-01-01'), []); assert.deepEqual(ids('--from', '2999-01-01'), []);
  refused(a, /real date/, 'search', '--from', '2026-02-30'); refused(a, /after/, 'search', '--from', '2026-02-02', '--to', '2026-02-01'); refused(a, /person, agent or rule/, 'search', '--actor', 'me');
});

test('an entry that is incomplete, too long or has extra fields is refused and nothing is written', async t => {
  const a = await app(); t.after(a.stop);
  const good = ['--actor', 'person', '--what', 'x'];
  refused(a, /who did it/, 'add', '--what', 'x'); refused(a, /who did it/, 'add', '--actor', 'me', '--what', 'x');
  refused(a, /what was done/, 'add', '--actor', 'person'); refused(a, /what was done/, 'add', '--actor', 'person', '--what', '  ');
  for (const [flag, max] of [['what', 1000], ['why', 4000], ['name', 100], ['project', 200], ['session', 300], ['commit', 300], ['file', 300]]) refused(a, /too long/, 'add', ...good, `--${flag}`, 'x'.repeat(max + 1));
  refused(a, /20 files/, 'add', ...good, ...Array(21).fill('--file=x'));
  for (const flag of ['kind', 'target', 'fingerprint', 'undoes', 'id', 'at', 'via', 'corrects']) refused(a, /Unknown option/, 'add', ...good, `--${flag}`, 'x');
  refused(a, /quotes/, 'add', '--actor', 'person', '--what', 'fixed', 'the', 'bug'); refused(a, /Give the ID/, 'correct', ...good); refused(a, /No entry has that ID/, 'correct', 'nope', ...good); refused(a, /add, search or correct/, 'approve');
  assert.equal(fs.existsSync(logOf(a)), false);
});

test('every record from the app still appears as the person\'s, and approvals still pass boxes', async t => {
  const a = await app(); t.after(a.stop);
  await decide(a, 'change', 'Say it shorter');
  const { last } = await a.draft([{ file: 'docs/PLAYBOOK.md', old_text: '# Example playbook (draft)', new_text: '# Example playbook' }]); await a.post('/api/apply', { id: last.draft.id });
  await decide(a, 'approve'); const s = await decide(a, 'approve'); await a.post('/api/undo', { id: s.recent[0].id });
  const before = bytes(a), raw = before.trim().split('\n').map(l => JSON.parse(l)), found = ok(a, 'search').reverse();
  assert.deepEqual(raw.map(r => r.kind), ['change asked', 'changed', 'approved', 'approved', 'undone']);
  assert.deepEqual(found.map(e => [e.id, e.at, e.kind]), raw.map(r => [r.id, r.at, r.kind]));
  for (const e of found) { assert.deepEqual(e.actor, { type: 'person' }); assert.equal(e.project, s.project); assert.ok(!e.what.includes('undefined'), e.what); }
  assert.equal(found[0].why, 'Say it shorter'); assert.deepEqual(found[1].links, { files: ['docs/PLAYBOOK.md'] }); assert.equal(found[4].undoes, raw[3].id);
  assert.equal(bytes(a), before, 'reading rewrites nothing');
  assert.deepEqual((await a.get('/api/state')).boxes.slice(0, 2).map(b => b.state), ['passed', 'waiting on you']);
});

test('a correction is a new entry; the wrong one stays as it was and is marked', async t => {
  const a = await app(); t.after(a.stop);
  const wrong = ok(a, 'add', '--actor', 'agent', '--what', 'Released on Tuesday', '--project', 'Other'), before = bytes(a);
  const right = ok(a, 'correct', wrong.id, '--actor', 'person', '--what', 'Released on Wednesday');
  assert.equal(right.corrects, wrong.id); assert.equal(right.project, 'Other');
  assert.ok(bytes(a).startsWith(before)); assert.equal(bytes(a).trim().split('\n').length, 2);
  for (const words of ['released', 'tuesday', 'wednesday']) assert.deepEqual(ok(a, 'search', words).map(e => [e.id, e.correctedBy]), [[right.id, undefined], [wrong.id, [right.id]]], words);
  assert.deepEqual(ok(a, 'search', 'wednesday', '--actor', 'person').map(e => e.id), [right.id]);
  assert.match(log(a, 'search', 'tuesday').stdout, new RegExp(`CORRECTED by ${right.id}`));
});

test('an entry dressed as an approval passes nothing, and Undo still reaches the latest decision', async t => {
  const a = await app(); t.after(a.stop);
  const s = await a.get('/api/state'), { ask, name } = s.boxes[0];
  ok(a, 'add', '--actor', 'person', '--name', 'approved', '--what', `approved Box 1: ${name}`, '--why', ask.text, '--session', ask.fingerprint, '--file', 'box-1');
  assert.deepEqual((await a.get('/api/state')).boxes, s.boxes);
  const { id } = (await decide(a, 'approve')).recent[0];
  ok(a, 'correct', id, '--actor', 'agent', '--what', 'undone: box-1 was not approved');
  for (let i = 0; i < 10; i++) ok(a, 'add', '--actor', 'agent', '--what', `change asked box-1 ${i}`);
  const now = await a.get('/api/state');
  assert.equal(now.boxes[0].state, 'passed'); assert.deepEqual(now.recent.map(r => [r.id, r.canUndo]), [[id, true]]);
  const r = await a.post('/api/undo', { id }); assert.equal(r.status, 200); assert.equal(r.json.boxes[0].state, 'waiting on you');
});

test('search tells a typed "Approved" from a real one, and marks an undone decision', async t => {
  const a = await app(); t.after(a.stop);
  const { id } = (await decide(a, 'approve')).recent[0], real = ok(a, 'search').find(e => e.id === id);
  ok(a, 'add', '--actor', 'person', '--what', real.what, '--project', 'x  via click in the workbench  [abc-12345678]');
  const heads = () => log(a, 'search', 'approved').stdout.split('\n').filter(l => /\[.+\]/.test(l));
  assert.match(heads()[0], /UTC  via command line/); assert.match(heads()[1], /UTC  via click in the workbench/); assert.doesNotMatch(heads()[1], /UNDONE/);
  await a.post('/api/undo', { id });
  assert.match(heads()[1], /UNDONE by/); assert.doesNotMatch(heads()[0], /UNDONE/);
});

test('search still works with a broken checklist or a hand-written entry that is missing parts', async t => {
  const a = await app(); t.after(a.stop);
  const { id } = ok(a, 'add', '--actor', 'person', '--what', 'Kept');
  fs.appendFileSync(logOf(a), ['{"kind":"entry","what":"no actor or links"}', 'null', '{}', '"text"', '[1,2]', '{"kind":"approved"}', JSON.stringify({ ...ok(a, 'search')[0], id: 'odd', links: { files: 5 } })].join('\n') + '\n');
  assert.equal((await a.get('/api/state')).boxes[0].state, 'waiting on you');
  assert.deepEqual(ok(a, 'search', '--from', '2020-01-01').map(e => e.id), [id]);
  fs.writeFileSync(a.cfg.stateFile, '{}');
  assert.deepEqual(ok(a, 'search').map(e => e.id), [id]);
});

test('an entry can\'t drive the terminal or fake another line', async t => {
  const a = await app(); t.after(a.stop);
  ok(a, 'add', '--actor', 'agent', '--what', 'one\nJan 1, 2026  person  fake\u001b[2J\u202e');
  assert.equal(log(a, 'search').stdout.trimEnd().split('\n').length, 2); assert.doesNotMatch(log(a, 'search').stdout, /[\u001b\u202e]/);
});

test('4 processes adding 200 entries each at once lose and garble nothing', async t => {
  const a = await app(); t.after(a.stop);
  const writers = [1, 2, 3, 4].map(n => spawn(process.execPath, [path.join(APP_DIR, 'test/add-entries.mjs'), n, 200, a.cfg.dataDir, a.cfg.stateFile], { stdio: ['pipe', 'pipe', 'inherit'] }));
  const ended = writers.map(w => new Promise(done => w.on('exit', done)));
  await Promise.all(writers.map(w => new Promise(ready => w.stdout.once('data', ready))));
  for (const w of writers) w.stdin.write('go');
  assert.deepEqual(await Promise.all(ended), [0, 0, 0, 0]);
  const recs = bytes(a).split('\n').filter(Boolean).map(l => JSON.parse(l)); // a garbled line throws here
  assert.equal(recs.length, 800); assert.equal(new Set(recs.map(r => r.id)).size, 800);
  for (const n of [1, 2, 3, 4]) {
    const own = recs.filter(r => r.actor.name === `writer-${n}`);
    assert.deepEqual(own.map(r => [r.what, r.why.length]), Array.from({ length: 200 }, (_, i) => [`entry ${i}`, (i * 97) % 4000]));
  }
  let turns = 0; recs.forEach((r, i) => { if (i && r.actor.name !== recs[i - 1].actor.name) turns++; });
  assert.ok(turns > 3, 'the writers really overlapped'); t.diagnostic(`the writer changed ${turns} times in 800 lines`);
  assert.equal(ok(a, 'search').length, 800);
});
