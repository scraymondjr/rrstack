import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { app } from './helpers.mjs';
import { APP_DIR, loadConfig } from '../lib/config.mjs';

const HOST = 'workbench.example', ORIGIN = `https://${HOST}`;
const READS = ['/', '/app.js', '/api/state', '/api/file?path=docs/PLAYBOOK.md'];
const open = async (t, origin = ORIGIN) => { const a = await app({ env: origin ? { WORKBENCH_PUBLIC_ORIGIN: origin } : {} }); t.after(a.stop); return a; };
/** GETs every read route and tries one write with the real token. `want` 200 means let through. */
async function expect(a, headers, want) {
  for (const url of READS) assert.equal((await a.raw('GET', url, { headers })).status, want, `GET ${url} ${JSON.stringify(headers)}`);
  const r = await a.post('/api/discard', { id: 'x' }, headers);
  assert.equal(r.status, want === 200 ? 404 : 403, `POST ${JSON.stringify(headers)}`); // 404: let through, no such draft
}

test('the public address works with its own https pages, with or without Origin', async t => {
  const a = await open(t);
  const page = { origin: ORIGIN, referer: `${ORIGIN}/`, 'sec-fetch-site': 'same-origin' };
  for (const host of [HOST, `${HOST}:443`, HOST.toUpperCase()]) {
    await expect(a, { host, ...page }, 200);
    await expect(a, { host }, 200);
  }
  await expect(a, { host: HOST, referer: ORIGIN }, 200);
  await expect(a, { host: HOST, 'sec-fetch-site': 'none' }, 200);
});

test('a decision made through the public address is recorded, and still needs the token', async t => {
  const a = await open(t);
  const headers = { host: HOST, origin: ORIGIN };
  const s = (await a.raw('GET', '/api/state', { headers })).json;
  const body = { target: 'box-1', fingerprint: s.boxes[0].ask.fingerprint, action: 'approve' };
  assert.equal((await a.post('/api/decide', body, { ...headers, 'x-workbench-token': 'wrong' })).status, 403);
  assert.equal((await a.post('/api/decide', body, headers)).status, 200);
  assert.equal((await a.get('/api/state')).boxes[0].state, 'passed');
});

test('localhost keeps working when a public address is set', async t => {
  const a = await open(t);
  for (const host of [`127.0.0.1:${a.port}`, `localhost:${a.port}`]) {
    await expect(a, { host }, 200);
    await expect(a, { host, origin: `http://${host}`, referer: `http://${host}/` }, 200);
  }
});

test('other hosts are refused, including look-alikes', async t => {
  const a = await open(t);
  for (const host of ['evil.example', `${HOST}.evil.example`, `evil-${HOST}`, `evil.${HOST}`, `${HOST}.`, `${HOST}:80`, `${HOST}:444`, `${HOST}:${a.port}`, `${HOST}:443.evil.example`, `user@${HOST}`, 'other.example', '127.0.0.1', `127.0.0.1:${a.port + 1}`])
    await expect(a, { host }, 403);
});

test('the public address refuses other pages, including http and localhost ones', async t => {
  const a = await open(t);
  const local = `http://127.0.0.1:${a.port}`;
  for (const bad of [{ origin: 'https://evil.example' }, { origin: 'null' }, { origin: `http://${HOST}` }, { origin: local }, { origin: `${ORIGIN}:8443` }, { origin: `${ORIGIN}.evil.example` }, { origin: `${ORIGIN}/` },
    { referer: 'https://evil.example/x' }, { referer: `http://${HOST}/` }, { referer: `${local}/` }, { referer: `${ORIGIN}.evil.example/` }, { referer: `${ORIGIN}@evil.example/` },
    { origin: ORIGIN, 'sec-fetch-site': 'cross-site' }, { origin: ORIGIN, 'sec-fetch-site': 'same-site' }])
    await expect(a, { host: HOST, ...bad }, 403);
});

test('localhost refuses the public page', async t => {
  const a = await open(t);
  for (const host of [`127.0.0.1:${a.port}`, `localhost:${a.port}`]) for (const bad of [{ origin: ORIGIN }, { referer: `${ORIGIN}/` }]) await expect(a, { host, ...bad }, 403);
});

test('a non-default port must be in the Host header', async t => {
  const a = await open(t, `${ORIGIN}:8443`);
  await expect(a, { host: `${HOST}:8443`, origin: `${ORIGIN}:8443` }, 200);
  for (const host of [HOST, `${HOST}:443`, `${HOST}:8444`]) await expect(a, { host }, 403);
  await expect(a, { host: `${HOST}:8443`, origin: ORIGIN }, 403);
});

test('unset: the public address is refused', async t => {
  const a = await open(t, null);
  assert.equal(a.cfg.publicOrigin, null);
  await expect(a, { host: HOST }, 403);
  await expect(a, { host: HOST, origin: ORIGIN }, 403);
  await expect(a, { origin: ORIGIN }, 403);
});

test('public responses carry the same security headers as local ones', async t => {
  const a = await open(t);
  const names = ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'cross-origin-resource-policy', 'cross-origin-opener-policy', 'cache-control'];
  const local = (await a.raw('GET', '/')).headers, outside = (await a.raw('GET', '/', { headers: { host: HOST } })).headers;
  for (const n of names) assert.equal(outside[n], local[n], n);
  assert.match(outside['content-security-policy'], /default-src 'none'; script-src 'self'/);
  assert.doesNotMatch(outside['content-security-policy'], /unsafe/);
  assert.equal(outside['access-control-allow-origin'], undefined);
});

const load = env => loadConfig({ WORKBENCH_DATA: path.join(APP_DIR, 'data-test', `cfg-${process.pid}`), ...env });

test('the public origin is normalised', () => {
  for (const [given, want, hosts] of [
    ['https://Workbench.Example', ORIGIN, [HOST, `${HOST}:443`]],
    [`${ORIGIN}:443`, ORIGIN, [HOST, `${HOST}:443`]],
    [`${ORIGIN}:8443`, `${ORIGIN}:8443`, [`${HOST}:8443`]],
  ]) { const c = load({ WORKBENCH_PUBLIC_ORIGIN: given }); assert.equal(c.publicOrigin, want); assert.deepEqual(c.publicHosts, hosts); }
  for (const env of [{}, { WORKBENCH_PUBLIC_ORIGIN: '' }]) assert.equal(load(env).publicOrigin, null);
});

// privacy-allow: refused origin fixtures include a dummy userinfo URL
const BAD = [`http://${HOST}`, HOST, `${ORIGIN}/`, `${ORIGIN}/app`, `${ORIGIN}?a=1`, `${ORIGIN}#a`, `https://user@${HOST}`, `https://user:pw@${HOST}`, `${ORIGIN} https://other.example`, `${ORIGIN},https://other.example`,
  ` ${ORIGIN}`, `${ORIGIN}\n`, `"${ORIGIN}"`, `${ORIGIN}:`, `${ORIGIN}:0`, `${ORIGIN}:70000`, `${ORIGIN}.`, 'https://', 'https://*.ts.net', 'https://a..b', 'https://127.1', 'https://127.0.0.1', 'https://localhost:4747', 'https:\\\\host'];
test('anything that is not exactly one https origin is refused', () => {
  for (const value of BAD) assert.throws(() => load({ WORKBENCH_PUBLIC_ORIGIN: value }), /WORKBENCH_PUBLIC_ORIGIN must be/, JSON.stringify(value));
});

test('the app does not start with a bad value, and says why', () => {
  const data = path.join(APP_DIR, 'data-test', `bad-${process.pid}`);
  const r = spawnSync(process.execPath, [path.join(APP_DIR, 'server.mjs')], { env: { ...process.env, PORT: '0', WORKBENCH_DATA: data, WORKBENCH_PUBLIC_ORIGIN: `http://${HOST}` }, encoding: 'utf8', timeout: 10000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /did not start\. WORKBENCH_PUBLIC_ORIGIN must be/);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
  assert.equal(fs.existsSync(data), false);
});
