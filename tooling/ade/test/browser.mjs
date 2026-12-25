// Drives headless Chrome directly (no extra packages).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { APP_DIR } from '../lib/config.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function browser() {
  // Kept inside this folder. The path is short because Chrome puts a socket in it.
  const base0 = path.join(APP_DIR, 'data-test'); fs.mkdirSync(base0, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base0, 'c-'));
  const p = spawn('/usr/bin/google-chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-gpu', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true, env: { ...process.env, TMPDIR: dir } });
  const base = await new Promise((ok, no) => { let b = ''; p.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/([^/]+)\//); if (m) ok(m[1]); }); p.on('exit', () => no(new Error('Chrome quit'))); setTimeout(() => no(new Error('Chrome slow')), 20000).unref(); });
  async function page(url, width, height) {
    const t = await (await fetch(`http://${base}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(ok => (ws.onopen = ok));
    let n = 0; const wait = new Map(), problems = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') problems.push(d.params.exceptionDetails.exception?.description || 'exception'); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') problems.push(d.params.entry.text); };
    const cmd = (method, params = {}) => new Promise((ok, no) => { const id = ++n; wait.set(id, d => d.error ? no(new Error(d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id, method, params })); });
    await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable');
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    const js = async e => { const r = await cmd('Runtime.evaluate', { expression: `(async()=>{${/\breturn\b/.test(e) ? e : `return (${e})`}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    const until = async (e, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await js(e).catch(() => false)) return; await sleep(40); } throw new Error('Never happened: ' + e); };
    const o = {
      cmd, js, until, problems,
      go: async u => { await cmd('Page.navigate', { url: u }); await until(`document.querySelector('#need').children.length > 0 && document.querySelector('#under').childNodes.length > 0`); },
      // A real mouse click at the button's place on screen, so anything covering it would make this fail.
      click: async (text, root = 'document') => {
        const at = await js(`const e=[...${root}.querySelectorAll('button,summary')].filter(x=>x.offsetParent!==null&&!x.disabled).find(x=>x.textContent.trim()===${JSON.stringify(text)})||[...${root}.querySelectorAll('button,summary')].filter(x=>x.offsetParent!==null&&!x.disabled).find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getClientRects()[0];return [r.x+Math.min(r.width/2,40),r.y+r.height/2]`);
        if (!at) throw new Error('No button: ' + text);
        for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      },
      type: text => cmd('Input.insertText', { text }),
      key: async key => { for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9 }[key], ...(key === 'Enter' && type === 'keyDown' && { text: '\r' }) }); },
      shot: async (file, full = false) => { await sleep(120); const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(full && { clip: { x: 0, y: 0, width, height: await js('document.documentElement.scrollHeight'), scale: 1 } }) }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
      sideways: () => js(`document.documentElement.scrollWidth - innerWidth`),
      close: () => { ws.close(); return fetch(`http://${base}/json/close/${t.id}`); },
    };
    await o.go(url); return o;
  }
  return { page, close: async () => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* gone */ } await sleep(200); fs.rmSync(dir, { recursive: true, force: true }); } };
}
