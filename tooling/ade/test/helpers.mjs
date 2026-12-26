import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { APP_DIR, loadConfig } from '../lib/config.mjs';
import { makeServer } from '../server.mjs';

const RUNS = path.join(APP_DIR, 'data-test');
let n = 0;
/** A private copy of the fixture project, its own history folder, and a running app on a free port. */
export async function app({ env = {}, dir } = {}) {
  dir ??= path.join(RUNS, `run-${process.pid}-${++n}`);
  if (!fs.existsSync(dir)) { fs.mkdirSync(dir, { recursive: true }); fs.cpSync(path.join(APP_DIR, 'fixtures/project'), path.join(dir, 'project'), { recursive: true }); }
  process.env.TMPDIR = dir;
  const cfg = loadConfig({ WORKBENCH_PROJECT_ROOT: path.join(dir, 'project'), WORKBENCH_STATE: path.join(dir, 'project/checklist.json'), WORKBENCH_DATA: path.join(dir, 'data'), WORKBENCH_CLAUDE_BIN: path.join(APP_DIR, 'test/fake-claude.mjs'), WORKBENCH_CLAUDE_TIMEOUT_MS: '8000', ...env });
  const server = makeServer(cfg);
  await new Promise(ok => server.listen(0, cfg.host, ok));
  const port = server.address().port;
  const a = {
    dir, cfg, server, port, url: `http://127.0.0.1:${port}`, project: cfg.root,
    file: name => path.join(cfg.root, name), read: name => fs.readFileSync(path.join(cfg.root, name), 'utf8'),
    // Plain http so tests can send any header a browser or attacker might.
    raw: (method, url, { headers = {}, body } = {}) => new Promise((ok, no) => {
      const r = http.request({ host: '127.0.0.1', port, method, path: url, headers }, res => { let t = ''; res.on('data', d => (t += d)); res.on('end', () => { let json; try { json = JSON.parse(t); } catch { /* html */ } ok({ status: res.statusCode, headers: res.headers, text: t, json }); }); });
      r.on('error', no); r.end(body);
    }),
    get: async u => (await a.raw('GET', u)).json,
    post: async (u, data, headers = {}) => a.raw('POST', u, { headers: { 'content-type': 'application/json', 'x-workbench-token': a.token, ...headers }, body: JSON.stringify(data) }),
    ask: async (text, thread) => {
      const r = await a.post('/api/ask', { text, thread }); if (r.status !== 200) return r;
      for (;;) { const t = await a.get('/api/thread?id=' + r.json.id); if (!t.working) return { id: r.json.id, last: t.messages.at(-1), thread: t }; await new Promise(s => setTimeout(s, 30)); }
    },
    show: (blocks, thread) => { fs.writeFileSync(path.join(dir, 'blocks.json'), JSON.stringify(blocks)); process.env.TMPDIR = dir; return a.ask('SHOW-BLOCKS', thread); },
    draft: edits => a.ask('EDITS:' + JSON.stringify(edits)),
    calls: () => fs.readFileSync(path.join(dir, 'fake-calls.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)),
    stop: () => new Promise(ok => { server.close(ok); server.closeAllConnections(); }),
  };
  a.token = (await a.get('/api/state')).token;
  return a;
}
export function snapshot(dir) {
  const out = {};
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.isFile()) out[path.relative(dir, p)] = fs.readFileSync(p, 'utf8'); } }; // never follows links
  walk(dir);
  return out;
}
