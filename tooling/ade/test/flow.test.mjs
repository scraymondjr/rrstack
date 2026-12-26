import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, snapshot } from './helpers.mjs';
import { APP_DIR } from '../lib/config.mjs';
import { changes } from '../lib/diff.mjs';

const PROMISE = 'For property managers with about 20–150 doors, we handle every repair request from first message to confirmed fix, and send emergencies straight to their on-call person, for $199 a month flat.';
const decide = async (a, action, note, target) => { const s = await a.get('/api/state'); const b = target ? s.items.find(i => i.target === target) : s.boxes.find(x => x.id === s.currentId); return a.post('/api/decide', { target: b.target, fingerprint: b.fingerprint || b.ask.fingerprint, action, note }); };

test('the shipped checklist says exactly what the Dec 22 plan says', async t => {
  assert.equal(fs.readFileSync(path.join(APP_DIR, 'checklist.json'), 'utf8'), fs.readFileSync(path.join(APP_DIR, 'fixtures/project/checklist.json'), 'utf8'));
  const a = await app(); t.after(a.stop);
  const s = await a.get('/api/state');
  assert.deepEqual(s.boxes.map(b => b.state), ['waiting on you', 'drafted', 'not started', 'not started', 'not started', 'drafted', 'not started', 'not started', 'not started']);
  assert.equal(s.currentId, 1); assert.equal(s.boxes[0].ask.text, PROMISE); assert.ok(a.read('docs/CURRENT.md').includes(PROMISE));
  assert.equal(s.items.length, 1); assert.deepEqual(s.recent, []); assert.deepEqual(s.notes, []);
  // every source link opens, and every named section is really there
  for (const src of [...s.boxes.flatMap(b => b.sources), ...s.items.map(i => i.source)]) { const f = await a.get(`/api/file?path=${src.file}&section=${encodeURIComponent(src.section || '')}`); assert.ok(f.text, src.file); if (src.section) assert.ok(f.hasSection, src.section); }
});

test('approve box 1, then box 2 is next; undo brings box 1 back', async t => {
  const a = await app(); t.after(a.stop);
  const files = snapshot(a.project);
  let s = (await decide(a, 'approve')).json;
  assert.equal(s.boxes[0].state, 'passed'); assert.equal(s.currentId, 2); assert.equal(s.boxes[1].state, 'waiting on you');
  assert.match(s.boxes[1].ask.shown, /Sam reports water under the sink[\s\S]*gas smell/);
  const rec = JSON.parse(fs.readFileSync(path.join(a.cfg.dataDir, 'log.jsonl'), 'utf8'));
  assert.equal(rec.words, PROMISE); assert.equal(rec.practice, true); assert.match(rec.atLocal, /^[A-Z][a-z]{2} \d+, \d{4}, \d+:\d\d [AP]M UTC$/);
  assert.deepEqual(snapshot(a.project), files, 'approving rewrites no project file');
  s = (await decide(a, 'approve')).json;
  assert.equal(s.currentId, 3); assert.equal(s.boxes[2].state, 'not started');
  assert.equal((await decide(a, 'approve').catch(() => ({ status: 'no ask' }))).status, 'no ask');
  s = (await a.post('/api/undo', { id: s.recent[0].id })).json; assert.equal(s.currentId, 2);
  s = (await a.post('/api/undo', { id: s.recent.find(r => r.canUndo).id })).json; assert.equal(s.currentId, 1); assert.equal(s.boxes[0].state, 'waiting on you');
  assert.equal((await a.post('/api/undo', { id: 'nope' })).status, 409);
});

test('change it needs a note, keeps his words, and doesn\'t pass the box', async t => {
  const a = await app(); t.after(a.stop);
  assert.equal((await decide(a, 'change', '  ')).status, 400);
  const s = (await decide(a, 'change', 'Say 20–100 doors <b>please</b>')).json;
  assert.equal(s.currentId, 1); assert.equal(s.boxes[0].state, 'drafted'); assert.equal(s.boxes[0].last.note, 'Say 20–100 doors <b>please</b>');
  // draft it, apply it: new wording is a fresh question for him
  const { last } = await a.ask('Draft the change I asked for on Box 1: Say 20–100 doors');
  assert.equal(last.draft.files.length, 2);
  const after = (await a.post('/api/apply', { id: last.draft.id })).json;
  assert.match(after.boxes[0].ask.text, /20–100 doors/); assert.equal(after.boxes[0].state, 'waiting on you');
  assert.match(a.read('docs/CURRENT.md'), /> For property managers with about 20–100 doors/);
  assert.equal((await decide(a, 'approve')).json.boxes[0].state, 'passed');
});

test('a yes covers only the words he saw', async t => {
  const a = await app(); t.after(a.stop);
  const old = await a.get('/api/state');
  const edit = (x, y) => fs.writeFileSync(a.cfg.stateFile, fs.readFileSync(a.cfg.stateFile, 'utf8').replace(x, y));
  edit('$199 a month flat.', '$299 a month flat.');
  const r = await a.post('/api/decide', { target: 'box-1', fingerprint: old.boxes[0].ask.fingerprint, action: 'approve' });
  assert.equal(r.status, 409); assert.equal(r.json.code, 'changed');
  assert.equal((await decide(a, 'approve')).json.boxes[0].state, 'passed');
  edit('$299 a month flat.', '$399 a month flat.');
  const s = await a.get('/api/state'); assert.equal(s.currentId, 1); assert.equal(s.boxes[0].state, 'waiting on you'); assert.equal(s.boxes[0].last.same, false);
  // same for box 2, whose words live in the plan
  await decide(a, 'approve'); assert.equal((await decide(a, 'approve')).json.boxes[1].state, 'passed');
  const plan = a.file('docs/CURRENT.md'); fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace('Sam reports a gas smell', 'Sam reports a smell'));
  assert.equal((await a.get('/api/state')).boxes[1].state, 'waiting on you');
});

test('only the open box can be decided; the small item can be decided any time', async t => {
  const a = await app(); t.after(a.stop);
  const s = await a.get('/api/state');
  assert.equal((await a.post('/api/decide', { target: 'box-2', fingerprint: s.boxes[1].ask.fingerprint, action: 'approve' })).status, 409);
  assert.equal((await a.post('/api/decide', { target: 'box-6', fingerprint: 'x', action: 'approve' })).status, 409);
  assert.equal((await a.post('/api/decide', { target: 'box-1', fingerprint: s.boxes[0].ask.fingerprint, action: 'maybe' })).status, 400);
  const n = (await decide(a, 'approve', '', 'item-early-setup-list')).json;
  assert.equal(n.items.length, 0); assert.equal(n.currentId, 1); assert.equal(n.recent[0].kind, 'approved');
});

test('edits by other agents show on refresh; a broken file says so', async t => {
  const a = await app(); t.after(a.stop);
  const good = fs.readFileSync(a.cfg.stateFile, 'utf8'), c = JSON.parse(good);
  c.boxes[2].state = 'drafted'; c.boxes[2].exists = 'Clickable screens.'; fs.writeFileSync(a.cfg.stateFile, JSON.stringify(c));
  assert.equal((await a.get('/api/state')).boxes[2].exists, 'Clickable screens.');
  for (const bad of ['{ oops', '[]', '{}', 'null', JSON.stringify({ ...c, boxes: c.boxes.slice(1) }), JSON.stringify({ ...c, boxes: c.boxes.map(b => ({ ...b, state: 'done' })) })]) {
    fs.writeFileSync(a.cfg.stateFile, bad); const s = await a.get('/api/state'); assert.match(s.broken, /checklist\.json/, bad);
  }
  assert.equal((await a.ask('hello')).last.kind, 'answer', 'asking still works while the checklist is broken');
  fs.rmSync(a.cfg.stateFile); assert.match((await a.get('/api/state')).broken, /missing/);
  assert.equal((await a.ask('hello')).status, 500);
  fs.writeFileSync(a.cfg.stateFile, good); assert.equal((await a.get('/api/state')).currentId, 1);
});

test('answers: files are checked, gaps are said, follow-ups carry the conversation', async t => {
  const a = await app(); t.after(a.stop);
  const one = await a.ask('What is waiting on me?');
  assert.deepEqual(one.last.files, ['checklist.json', 'docs/CURRENT.md', 'docs/PLAYBOOK.md']);
  assert.deepEqual((await a.ask('CLAIMS')).last.files, ['checklist.json'], 'files Claude never had in front of it are dropped');
  const two = await a.ask('What colour is the logo?', one.id); assert.equal(two.last.inFiles, false); assert.equal(two.thread.messages.length, 4);
  assert.match(a.calls().at(-1).prompt, /## Conversation so far\nPerson: What is waiting on me\?\n\nYou: \*\*Box 1\*\*/);
  const s = await a.get('/api/state'); assert.equal(s.threads.length, 2);
});

test('when Claude fails, the thread says why and still works', async t => {
  const a = await app({ env: { WORKBENCH_CLAUDE_TIMEOUT_MS: '700' } }); t.after(a.stop);
  let id;
  for (const [m, code] of [['HANG', 'timeout'], ['CRASH', 'failed'], ['GARBAGE', 'failed'], ['SIGNED-OUT', 'signed-out']]) { const r = await a.ask(m, id); id = r.id; assert.equal(r.last.kind, 'problem'); assert.equal(r.last.code, code, m); assert.ok(r.last.text.length > 20); }
  assert.equal((await a.ask('and now?', id)).last.kind, 'answer');
  const b = await app({ env: { WORKBENCH_CLAUDE_BIN: '/no/such/claude' } }); t.after(b.stop);
  assert.equal((await b.ask('hi')).last.code, 'start');
});

test('one question at a time, and Stop works', async t => {
  const a = await app(); t.after(a.stop);
  const r = await a.post('/api/ask', { text: 'HANG' });
  assert.equal((await a.post('/api/ask', { text: 'second' })).status, 409);
  await a.post('/api/stop', {});
  let th; do { th = await a.get('/api/thread?id=' + r.json.id); } while (th.working);
  assert.equal(th.messages.at(-1).code, 'stopped');
  for (const text of ['', '   ', 5, null, 'x'.repeat(4001)]) assert.equal((await a.post('/api/ask', { text })).status, 400);
  assert.equal((await a.post('/api/ask', { text: 'x', thread: '../../x' })).status, 404);
});

test('apply writes once; discard and stale drafts write nothing', async t => {
  const a = await app(); t.after(a.stop);
  const start = snapshot(a.project);
  const d1 = (await a.ask('Change box 2\'s name to "Core walkthrough"')).last.draft;
  assert.deepEqual(snapshot(a.project), start, 'drafting writes nothing');
  assert.equal((await a.post('/api/discard', { id: d1.id })).status, 200); assert.deepEqual(snapshot(a.project), start, 'discarding writes nothing');
  assert.equal((await a.post('/api/apply', { id: d1.id })).status, 409);
  const d2 = (await a.ask('Change box 2\'s name to "Core walkthrough"')).last.draft;
  fs.chmodSync(a.cfg.stateFile, 0o644);
  const s = (await a.post('/api/apply', { id: d2.id })).json;
  assert.equal(s.boxes[1].name, 'Core walkthrough'); assert.equal(s.recent[0].kind, 'changed'); assert.equal(fs.statSync(a.cfg.stateFile).mode & 0o777, 0o644);
  const now = snapshot(a.project); assert.deepEqual(Object.keys(now), Object.keys(start)); assert.deepEqual(Object.keys(now).filter(k => now[k] !== start[k]), ['checklist.json']);
  assert.equal((await a.post('/api/apply', { id: d2.id })).status, 409);
  // two files, one of which moves on: neither is written
  const d3 = (await a.draft([{ file: 'docs/PLAYBOOK.md', old_text: '# Example playbook (draft)', new_text: '# P' }, { file: 'notes/BRIEF.md', old_text: '# Example Desk (managed)', new_text: '# B' }])).last.draft;
  fs.appendFileSync(a.file('notes/BRIEF.md'), '\nsomeone else\n');
  const r = await a.post('/api/apply', { id: d3.id }); assert.equal(r.status, 409); assert.equal(r.json.code, 'changed'); assert.equal(a.read('docs/PLAYBOOK.md'), start['docs/PLAYBOOK.md']);
});

test('unusable drafts are refused in plain words', async t => {
  const a = await app(); t.after(a.stop);
  const f = 'docs/PLAYBOOK.md';
  for (const [edits, why] of [[[], /did not say/], [[{ file: f, old_text: 'not in there', new_text: 'x' }], /aren't in/], [[{ file: f, old_text: 'the', new_text: 'x' }], /appear \d+ times/], [[{ file: f, old_text: '', new_text: 'x' }], /incomplete/], [[{ file: f, old_text: '# Example', new_text: '# Example' }], /same as/], [[{ file: 'checklist.json', old_text: '"boxes": [', new_text: '"boxes": [[' }], /break the checklist/], [[{ file: 'checklist.json', old_text: '"id": 9,', new_text: '"id": 10,' }], /break the checklist/]]) {
    const { last } = await a.draft(edits); assert.equal(last.kind, 'problem'); assert.match(last.text, why);
  }
  // "$&" style text must be written as is
  const d = (await a.draft([{ file: f, old_text: '# Example playbook (draft)', new_text: "# $& $1 $' cost" }])).last.draft;
  await a.post('/api/apply', { id: d.id }); assert.ok(a.read(f).startsWith("# $& $1 $' cost\n"));
});

test('history survives a restart, even mid-question or with a torn line', async t => {
  const a = await app(); const { id } = await a.ask('What is waiting on me?'); await decide(a, 'approve');
  const d = (await a.ask('Change box 2\'s name to "Kept"', id)).last.draft;
  await a.stop();
  fs.appendFileSync(path.join(a.cfg.dataDir, 'log.jsonl'), '{"torn');
  const hung = 'aaaaaaaa-00000000'; fs.writeFileSync(path.join(a.cfg.dataDir, 'threads', hung + '.jsonl'), '{"id":"x","from":"you","text":"lost?","atLocal":"x"}\n');
  const b = await app({ dir: a.dir }); t.after(b.stop);
  const s = await b.get('/api/state'); assert.equal(s.boxes[0].state, 'passed'); assert.equal(s.latestThread, id);
  assert.equal((await b.get('/api/thread?id=' + id)).messages.length, 4);
  assert.equal((await b.get('/api/thread?id=' + hung)).messages.at(-1).code, 'restart');
  assert.notEqual(b.token, a.token);
  assert.equal((await b.post('/api/apply', { id: d.id })).json.boxes[1].name, 'Kept', 'a draft from before the restart still applies');
  assert.equal((await decide(b, 'approve')).json.currentId, 3, 'a decision after a torn line is still recorded');
});

test('before and after always rebuild the originals', () => {
  const A = ['a b c', 'x', '', 'one two three', 'same'], pick = () => A[Math.floor(Math.random() * A.length)];
  for (let i = 0; i < 300; i++) {
    const x = Array.from({ length: i % 9 }, pick), y = Array.from({ length: (i * 7) % 9 }, pick);
    const from = x.join('\n').split('\n'), out = []; let at = 0;
    for (const c of changes(x.join('\n'), y.join('\n'))) {
      while (at < c.line - 1) out.push(from[at++]);
      if (c.removed) assert.equal(c.before.map(p => p.t).join(''), from.slice(at, at + c.removed).join('\n'));
      at += c.removed; if (c.added) out.push(...c.after.map(p => p.t).join('').split('\n'));
    }
    assert.equal([...out, ...from.slice(at)].join('\n'), y.join('\n'));
  }
  const [c] = changes('For 20–150 doors, flat.', 'For 20–100 doors, flat.');
  assert.deepEqual(c.before.filter(p => p.mark).map(p => p.t), ['150']); assert.deepEqual(c.after.filter(p => p.mark).map(p => p.t), ['100']);
});
