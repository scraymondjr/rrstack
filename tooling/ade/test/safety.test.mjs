import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, snapshot } from './helpers.mjs';
import { render } from '../lib/md.mjs';

test('listens on 127.0.0.1 only', async t => {
  const a = await app(); t.after(a.stop);
  assert.equal(a.server.address().address, '127.0.0.1');
});

test('Host, Origin, Referer and Sec-Fetch-Site: only the app itself gets in', async t => {
  const a = await app(); t.after(a.stop);
  const own = a.url;
  const cases = [
    [{}, 200], [{ host: `localhost:${a.port}` }, 200], [{ origin: own, referer: own + '/', 'sec-fetch-site': 'same-origin' }, 200], [{ 'sec-fetch-site': 'none' }, 200],
    [{ host: 'evil.example' }, 403], [{ host: `evil.example:${a.port}` }, 403], [{ host: '127.0.0.1' }, 403], [{ host: `127.0.0.1:${a.port + 1}` }, 403], [{ host: `127.0.0.1:${a.port}.evil.example` }, 403],
    [{ origin: 'https://evil.example' }, 403], [{ origin: 'null' }, 403], [{ origin: `http://127.0.0.1:${a.port + 1}` }, 403], [{ origin: `http://localhost:${a.port}` }, 403], [{ origin: own + '.evil.example' }, 403],
    [{ referer: 'https://evil.example/x' }, 403], [{ referer: own + '.evil.example/' }, 403],
    [{ 'sec-fetch-site': 'cross-site' }, 403], [{ 'sec-fetch-site': 'same-site' }, 403],
  ];
  for (const [headers, want] of cases) {
    for (const url of ['/', '/api/state', '/api/file?path=docs/PLAYBOOK.md']) assert.equal((await a.raw('GET', url, { headers })).status, want, `GET ${url} ${JSON.stringify(headers)}`);
    const s = await a.get('/api/state');
    const r = await a.raw('POST', '/api/discard', { headers: { 'content-type': 'application/json', 'x-workbench-token': s.token, ...headers }, body: '{"id":"x"}' });
    assert.equal(r.status, want === 200 ? 404 : 403, `POST ${JSON.stringify(headers)}`); // 404: let through, no such draft
  }
});

test('writes need this run\'s token and JSON', async t => {
  const a = await app(); t.after(a.stop);
  const s = await a.get('/api/state'), body = JSON.stringify({ target: 'box-1', fingerprint: s.boxes[0].ask.fingerprint, action: 'approve' });
  for (const u of ['ask', 'stop', 'decide', 'undo', 'apply', 'discard']) for (const tok of [undefined, '', 'wrong', '0'.repeat(48)])
    assert.equal((await a.raw('POST', '/api/' + u, { headers: { 'content-type': 'application/json', ...(tok !== undefined && { 'x-workbench-token': tok }) }, body })).status, 403);
  assert.equal((await a.raw('POST', '/api/decide', { headers: { 'content-type': 'text/plain', 'x-workbench-token': a.token }, body })).status, 415);
  assert.equal((await a.raw('POST', '/api/decide', { headers: { 'content-type': 'application/json', 'x-workbench-token': a.token }, body: '{bad' })).status, 400);
  assert.equal((await a.raw('POST', '/api/ask', { headers: { 'content-type': 'application/json', 'x-workbench-token': a.token }, body: JSON.stringify({ text: 'x'.repeat(70000) }) })).status, 413);
  assert.equal((await a.raw('GET', '/api/decide')).status, 404);
  assert.equal(fs.existsSync(path.join(a.cfg.dataDir, 'log.jsonl')), false, 'nothing was recorded');
});

test('drafts can only touch the checklist and .md files in two folders', async t => {
  const a = await app(); t.after(a.stop);
  fs.writeFileSync(path.join(a.dir, 'outside.md'), 'outside text');
  fs.symlinkSync(path.join(a.dir, 'outside.md'), a.file('docs/link.md'));
  fs.mkdirSync(path.join(a.dir, 'elsewhere')); fs.writeFileSync(path.join(a.dir, 'elsewhere/outside.md'), 'outside text');
  fs.symlinkSync(path.join(a.dir, 'elsewhere'), a.file('docs/linkdir'));
  fs.symlinkSync(a.file('plan/PLAN.md'), a.file('notes/planlink.md'));
  fs.writeFileSync(a.file('docs/script.sh'), 'outside text'); fs.writeFileSync(a.file('docs/.hidden.md'), 'outside text');
  fs.mkdirSync(a.file('docs/dir.md'));
  const before = snapshot(a.dir + '/project');
  const bad = ['../outside.md', 'docs/../../outside.md', 'docs/../plan/PLAN.md', path.join(a.dir, 'outside.md'), a.file('docs/PLAYBOOK.md'), '/etc/passwd', 'docs/link.md', 'docs/linkdir/outside.md', 'notes/planlink.md',
    'plan/PLAN.md', 'product-model/README.md', 'docs/script.sh', 'docs/.hidden.md', 'docs/dir.md', 'docs/new-file.md', 'docs', 'docs/', '', 'docs\\PLAYBOOK.md', 'docs/PLAYBOOK.md\0.md', './docs/PLAYBOOK.md', 'docs//PLAYBOOK.md', 'data/log.jsonl', 'checklist.json/..', 42, null, 'DOCS/PLAYBOOK.md'];
  for (const file of bad) {
    const { last } = await a.draft([{ file, old_text: 'outside text', new_text: 'pwned' }]);
    assert.equal(last.kind, 'problem', `should refuse ${file}`); assert.equal(last.draft, undefined);
  }
  assert.deepEqual(snapshot(a.dir + '/project'), before);
  assert.equal(fs.readFileSync(path.join(a.dir, 'outside.md'), 'utf8'), 'outside text');
});

test('a link swapped in after drafting is caught at Apply', async t => {
  const a = await app(); t.after(a.stop);
  const text = a.read('docs/PLAYBOOK.md');
  const { last } = await a.draft([{ file: 'docs/PLAYBOOK.md', old_text: '# Example playbook (draft)', new_text: '# X' }]);
  const outside = path.join(a.dir, 'outside.md'); fs.writeFileSync(outside, text); // same contents, so only the location check can catch it
  fs.rmSync(a.file('docs/PLAYBOOK.md')); fs.symlinkSync(outside, a.file('docs/PLAYBOOK.md'));
  const r = await a.post('/api/apply', { id: last.draft.id });
  assert.equal(r.status, 400); assert.equal(fs.readFileSync(outside, 'utf8'), text);
});

test('the file viewer stays inside the project folders', async t => {
  const a = await app(); t.after(a.stop);
  fs.writeFileSync(path.join(a.dir, 'outside.md'), 'x'); fs.symlinkSync(path.join(a.dir, 'outside.md'), a.file('docs/link.md'));
  for (const p of ['/etc/passwd', '../outside.md', 'docs/../../outside.md', 'docs/link.md', 'docs/%2e%2e/x.md', 'data/log.jsonl', '', '.git/config', 'product-model/scripts/status.py'])
    assert.ok([400, 404].includes((await a.raw('GET', '/api/file?path=' + encodeURIComponent(p))).status), p);
  for (const p of ['docs/PLAYBOOK.md', 'notes/BRIEF.md', 'plan/PLAN.md', 'product-model/OVERVIEW.md', 'checklist.json'])
    assert.equal((await a.raw('GET', '/api/file?path=' + p)).status, 200, p);
  for (const p of ['/../server.mjs', '/server.mjs', '/..%2fserver.mjs', '/__proto__', '/constructor', '/data/log.jsonl']) assert.equal((await a.raw('GET', p)).status, 404, p);
});

test('nothing but a click passes a box', async t => {
  const a = await app(); t.after(a.stop);
  // through a draft
  const { last } = await a.draft([{ file: 'checklist.json', old_text: '"name": "Customer and promise",\n      "state": "drafted"', new_text: '"name": "Customer and promise",\n      "state": "passed"' }]);
  assert.equal(last.kind, 'problem'); assert.match(last.text, /Only your click/);
  // by another program editing the file
  fs.writeFileSync(a.cfg.stateFile, fs.readFileSync(a.cfg.stateFile, 'utf8').replaceAll('"state": "drafted"', '"state": "passed"'));
  const s = await a.get('/api/state');
  assert.equal(s.boxes.filter(b => b.state === 'passed').length, 0); assert.equal(s.boxes[0].state, 'waiting on you'); assert.equal(s.notes.length, 3);
});

test('markdown can\'t carry script', () => {
  const evil = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](JaVaScRiPt:alert(1))', '[x](data:text/html,<script>1</script>)', '[x](//evil.example)', '![x](https://e.example/a"onerror="alert(1))', '[x](https://e.example/"onmouseover="alert(1))', '`<script>`', '```\n<script>\n```', '```mermaid\n<script>\n```', '| <script> | b |\n|---|---|\n| <img onerror=x> | [a](javascript:x) |', '# <svg onload=x>', '- <iframe src=x>', '> <object>', '[<img src=x onerror=1>](https://e.example)', '[a](docs/"><script>.md)', '\u00000\u0000', '**<b onclick=x>**', '<https://e.example/"onclick="x>'];
  for (const m of evil) {
    const html = render(m, 'docs/x.md');
    const tags = [...html.matchAll(/<\/?([a-z0-9]+)((?:\s+[a-z-]+(?:="[^"<>]*")?)*)\s*>/gi)];
    assert.equal(html.replace(/<\/?([a-z0-9]+)((?:\s+[a-z-]+(?:="[^"<>]*")?)*)\s*>/gi, '').includes('<'), false, `stray tag in ${html}`);
    for (const [, tag, attrs] of tags) { assert.match(tag, /^(p|a|code|pre|strong|em|del|br|hr|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|div|details|summary|blockquote|button|span)$/i, html); assert.doesNotMatch(attrs.replace(/="[^"]*"/g, '='), /\son\w+=/i, html); assert.doesNotMatch(attrs, /href="(?!https?:)/i, html); }
  }
});

test('pages carry a strict content policy', async t => {
  const a = await app(); t.after(a.stop);
  const r = await a.raw('GET', '/');
  assert.match(r.headers['content-security-policy'], /default-src 'none'; script-src 'self'/); assert.doesNotMatch(r.headers['content-security-policy'], /unsafe/);
  assert.equal(r.headers['x-frame-options'], 'DENY'); assert.equal(r.headers['access-control-allow-origin'], undefined);
});

test('how Claude is started: read-only, user words on stdin, no key', async t => {
  process.env.ANTHROPIC_API_KEY = 'fake-not-a-key'; t.after(() => delete process.env.ANTHROPIC_API_KEY);
  const a = await app(); t.after(a.stop);
  const nasty = 'hello $(touch pwned) `touch pwned`; touch pwned --dangerously-skip-permissions';
  await a.ask(nasty);
  const c = a.calls().at(-1), val = f => c.argv[c.argv.indexOf(f) + 1];
  assert.equal(val('--tools'), 'Read,Grep,Glob'); assert.equal(val('--allowedTools'), 'Read,Grep,Glob'); assert.equal(val('--setting-sources'), ''); assert.equal(val('--permission-mode'), 'dontAsk');
  for (const f of ['--restricted', '--strict-mcp-config', '--safe-mode']) assert.ok(c.argv.includes(f), f);
  assert.ok(!c.argv.some(x => x.includes('touch pwned'))); assert.ok(c.prompt.endsWith(nasty));
  assert.ok(!c.env.includes('ANTHROPIC_API_KEY')); assert.ok(!c.env.some(k => /TOKEN|SECRET|CLAUDECODE/.test(k) && k !== 'CLAUDE_CODE_OAUTH_TOKEN'));
  assert.equal(fs.readdirSync(a.dir, { recursive: true }).some(f => /pwned/.test(f)), false);
});

test('Claude is stopped if it ever starts with more tools than allowed', async t => {
  const a = await app(); t.after(a.stop);
  for (const m of ['EXTRA-TOOL', 'EXTRA-MCP']) { const { last } = await a.ask(m); assert.equal(last.code, 'unsafe'); }
});
