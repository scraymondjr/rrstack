import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { APP_DIR, loadConfig } from './lib/config.mjs';
import { Refused, readFile, section } from './lib/files.mjs';
import { view, decide, undo } from './lib/checklist.mjs';
import * as drafts from './lib/drafts.mjs';
import { makeThreads } from './lib/threads.mjs';
import { render } from './lib/md.mjs';

const STATIC = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/icon.svg': ['icon.svg', 'image/svg+xml'] };
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin', 'cross-origin-opener-policy': 'same-origin', 'cache-control': 'no-store',
};

export function makeServer(cfg) {
  const runKey = crypto.randomBytes(24).toString('hex'); // new every run; every write must carry it
  const threads = makeThreads(cfg);

  function guard(req) {
    const port = req.socket.localPort;
    const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    const host = req.headers.host;
    const outside = !hosts.includes(host) && cfg.publicHosts.includes(String(host).toLowerCase());
    if (!outside && !hosts.includes(host)) throw new Refused('This app only answers on this computer.', 403, 'host');
    const own = outside ? cfg.publicOrigin : `http://${host}`; // each address accepts only its own pages
    const { origin, referer } = req.headers, site = req.headers['sec-fetch-site'];
    if (origin !== undefined && origin !== own) throw new Refused('That request came from another site.', 403, 'origin');
    if (referer !== undefined && referer !== own && !referer.startsWith(own + '/')) throw new Refused('That request came from another site.', 403, 'origin');
    if (site !== undefined && site !== 'same-origin' && site !== 'none') throw new Refused('That request came from another site.', 403, 'origin');
    if (req.method === 'POST') {
      const given = Buffer.from(String(req.headers['x-workbench-token'] || '')), real = Buffer.from(runKey);
      if (given.length !== real.length || !crypto.timingSafeEqual(given, real)) throw new Refused('This page is from before the app restarted. Reload it and try again.', 403, 'token');
      if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Refused('Unexpected request.', 415);
    }
  }
  const body = req => new Promise((ok, no) => {
    const bits = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > 64_000) { no(new Refused('That message is too large.', 413)); req.pause(); } else bits.push(c); });
    req.on('end', () => { try { const j = JSON.parse(Buffer.concat(bits).toString('utf8')); if (!j || typeof j !== 'object') throw 0; ok(j); } catch { no(new Refused('Unexpected request.')); } });
    req.on('error', no);
  });

  function state() {
    const base = { token: runKey, practice: cfg.practice, latestThread: threads.latest(), threads: threads.list() };
    try {
      const v = view(cfg);
      for (const b of v.boxes) if (b.ask?.shown) b.ask.shownHtml = render(b.ask.shown, b.ask.show.file);
      return { ...base, ...v };
    } catch (e) { if (e instanceof Refused) return { ...base, broken: e.message }; throw e; }
  }
  const GET = {
    '/api/state': () => state(),
    '/api/thread': q => threads.get(q.get('id')),
    '/api/file': q => {
      const name = q.get('path'), text = readFile(cfg, name), part = q.get('section');
      const md = name.endsWith('.md');
      return { name, text, html: md ? render(text, name) : null, hasSection: part ? section(text, part) !== null : false };
    },
  };
  const POST = {
    '/api/ask': b => ({ id: threads.ask(b.text, b.thread) }),
    '/api/stop': () => { threads.stop(); return {}; },
    '/api/decide': b => { decide(cfg, b); return state(); },
    '/api/undo': b => { undo(cfg, b.id); return state(); },
    '/api/apply': b => { drafts.apply(cfg, b.id, threads.summaryFor(b.id)); return state(); },
    '/api/discard': b => { drafts.close(cfg, b.id, 'discarded'); return state(); },
  };

  return http.createServer(async (req, res) => {
    const send = (status, type, data) => { res.writeHead(status, { ...HEADERS, 'content-type': `${type}; charset=utf-8` }); res.end(req.method === 'HEAD' ? undefined : data); };
    let url = { pathname: '?' };
    try {
      guard(req);
      url = new URL(req.url, 'http://x');
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (Object.hasOwn(STATIC, url.pathname)) { const [f, type] = STATIC[url.pathname]; return send(200, type, fs.readFileSync(path.join(APP_DIR, 'public', f))); }
        if (Object.hasOwn(GET, url.pathname)) return send(200, 'application/json', JSON.stringify(GET[url.pathname](url.searchParams)));
      } else if (req.method === 'POST' && Object.hasOwn(POST, url.pathname)) {
        const result = POST[url.pathname](await body(req));
        return send(200, 'application/json', JSON.stringify(result));
      }
      throw new Refused('Nothing here.', 404, 'missing');
    } catch (e) {
      const known = e instanceof Refused;
      if (!known) console.error(`${req.method} ${url.pathname}: ${e.code || e.name}`); // never the content
      if (!res.headersSent) { if (e.status === 413) res.setHeader('connection', 'close'); send(known ? e.status : 500, 'application/json', JSON.stringify({ error: known ? e.message : 'Something went wrong in the app. Nothing was changed.', code: known ? e.code : 'broken' })); }
    }
  }).on('close', () => threads.stop());
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === path.join(APP_DIR, 'server.mjs')) {
  process.umask(0o077);
  let cfg;
  try { cfg = loadConfig(); } catch (e) { console.error(`The workbench did not start. ${e.message}`); process.exit(1); }
  const server = makeServer(cfg);
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${cfg.port} is already in use.` : e.code); process.exit(1); });
  server.listen(cfg.port, cfg.host, () => console.log(`Workbench is at http://${cfg.host}:${server.address().port}${cfg.practice ? ' (practice copy)' : ''}`));
  const bye = () => { server.close(); server.closeAllConnections(); setTimeout(() => process.exit(0), 100); };
  process.on('SIGTERM', bye); process.on('SIGINT', bye);
}
