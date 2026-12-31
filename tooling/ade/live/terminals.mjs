// Real terminals inside the app. Each one lives in Herdr, so it stays alive when the page or the app closes,
// and any agent's own terminal can be shown the same way. term_view.py holds the view that is sent to the page.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { herdr } from './harness.mjs';

const within = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+n) || lo));
const env = () => ({ ...Object.fromEntries(['HOME', 'PATH', 'USER', 'LOGNAME', 'LANG', 'TMPDIR', 'SHELL'].filter(k => process.env[k]).map(k => [k, process.env[k]])), TERM: 'xterm-256color', COLORTERM: 'truecolor' });

export function makeTerminals(cfg, { attach = t => ['hc', 'attach', t], ...hc } = herdr) {
  const file = path.join(cfg.data, 'terminals.json'), views = new Map();
  let L = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const save = () => fs.writeFileSync(file, JSON.stringify(L), { mode: 0o600 });
  const view = id => { const v = views.get(id); if (!v) throw new Error('This terminal view has closed.'); return v; };
  return {
    view: () => L,
    add(t, p, name) { L = [...L.filter(x => x.t !== t), { t, p, name }]; save(); return t; },
    async open(p, dir, name) { return this.add(await hc.start([process.env.SHELL || '/bin/zsh', '-l'], dir, `ade-${crypto.randomBytes(3).toString('hex')}`), p, name); },
    async close(t) { if (!L.some(x => x.t === t)) throw new Error('This terminal belongs to an agent, so it is not closed from here.'); await hc.stop(t); L = L.filter(x => x.t !== t); save(); },
    /** Forget the ones that have ended. */
    async tidy() { if (!L.length) return; const live = new Set((await hc.list()).filter(x => x.state === 'live').map(x => x.address)), now = L.filter(x => live.has(x.t)); if (now.length !== L.length) { L = now; save(); } },
    show(res, headers, t, rows, cols) {
      if (!/^t[0-9a-z]{1,8}$/.test(t)) throw new Error('No such terminal.');
      const id = crypto.randomBytes(12).toString('hex'), c = spawn('python3', [path.join(import.meta.dirname, 'term_view.py'), String(within(rows, 5, 200)), String(within(cols, 20, 400)), ...attach(t)], { env: env(), stdio: ['pipe', 'pipe', 'ignore'] });
      views.set(id, c); const end = () => { views.delete(id); c.kill(); res.end(); };
      c.stdin.on('error', () => {}); c.on('error', end); c.on('close', end); res.on('close', end);
      res.writeHead(200, { ...headers, 'content-type': 'application/octet-stream', 'x-view': id }); res.flushHeaders(); c.stdout.pipe(res);
    },
    type(id, data) { if (typeof data !== 'string' || !/^[A-Za-z0-9+/=]*$/.test(data)) throw new Error('Unexpected input.'); view(id).stdin.write(JSON.stringify({ d: data }) + '\n'); },
    size(id, rows, cols) { view(id).stdin.write(JSON.stringify({ s: [within(rows, 5, 200), within(cols, 20, 400)] }) + '\n'); },
  };
}
