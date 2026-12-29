// Every coding agent the ADE can use, and how to talk to it. They all run in Herdr terminals, so starting,
// watching and answering work the same way for each. Adding one means adding a line here.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const say = (cmd, args, ms = 30_000) => new Promise((ok, no) => { execFile(cmd, args, { timeout: ms, maxBuffer: 32e6 }, (e, out, err) => { if (!e) return ok(String(out)); let m = String(err || out || e.message).trim(); try { m = JSON.parse(m).error.message; } catch { /* plain text */ } no(new Error(m.slice(0, 500))); }).stdin.end(); });
const words = s => s.split('\n').map(l => l.trim().split(/\s+/)[0]).filter(Boolean);
// Each may edit files and run commands in its own copy without asking. None is started with its safety checks off.
export const HARNESS = {
  claude: { name: 'Claude Code', argv: (t, m) => ['claude', t, ...(m ? ['--model', m] : []), '--permission-mode', 'auto'], models: async () => ['opus', 'sonnet', 'haiku', 'fable'] },
  codex: { name: 'Codex', argv: (t, m) => ['codex', ...(m ? ['-m', m] : []), '-s', 'workspace-write', '-c', 'sandbox_workspace_write.network_access=true', '-a', 'never', t], models: async () => JSON.parse(await say('codex', ['debug', 'models'])).models.filter(m => m.visibility === 'list').map(m => m.slug) },
  agy: { name: 'Antigravity', argv: (t, m) => ['agy', ...(m ? ['--model', m] : []), '--mode', 'auto', '--prompt-interactive', t], models: async () => words(await say('agy', ['models'])).filter(m => m.includes('-')) },
  opencode: { name: 'OpenCode', argv: (t, m) => ['opencode', ...(m ? ['-m', m] : []), '--prompt', t], models: async () => words(await say('opencode', ['models'])).filter(m => m.includes('/')) },
  'pi-free': { name: 'Pi, free models', argv: (t, m) => ['pi-free', ...(m ? ['--model', m] : []), t], models: async () => [] },
};
const there = bin => (process.env.PATH || '').split(':').some(d => { try { fs.accessSync(path.join(d, bin), fs.constants.X_OK); return true; } catch { return false; } });
/** What is installed here, with each one's models. */
export async function installed(only) {
  return Promise.all(Object.entries(HARNESS).filter(([id]) => there(id) && (!only?.length || only.includes(id))).map(async ([id, h]) => ({ id, name: h.name, models: await h.models().catch(() => []) })));
}

export const herdr = {
  async start(argv, cwd, name) { return JSON.parse(await say('hc', ['run', '--bg', '--json', '--no-parent', '--no-notify', '--name', name, '--cwd', cwd, '--', ...argv])).address; },
  async list() { return JSON.parse(await say('hc', ['ls', '--json'])).terminals; },
  async get(t) { return JSON.parse(await say('hc', ['get', t, '--json'])); },
  async read(t, lines = 0) { return JSON.parse(await say('hc', ['read', t, '--json', '--lines', String(lines)])).text; },
  /** Herdr says "done" for a finished turn nobody has looked at. A dialog or a half-typed draft is never typed over. */
  async send(t, text) {
    if (/^\s*[/!#]/.test(text)) throw new Error('A message cannot start with /, ! or #, because the agent would run it as a command.');
    const state = (await herdr.get(t)).status?.state;
    if (!['idle', 'done'].includes(state)) throw new Error(state === 'working' ? 'It is working right now. Try again when it stops.' : 'It is waiting on a prompt of its own. Open it in Herdr.');
    await say('hc', ['send', ...(state === 'idle' ? ['--if', 'idle'] : []), '--', t, text]);
  },
  async keys(t, key) { await say('hc', ['keys', t, key]); },
  async stop(t) { await say('hc', ['kill', t]).catch(() => {}); await say('hc', ['rm', t]).catch(() => {}); },
};
