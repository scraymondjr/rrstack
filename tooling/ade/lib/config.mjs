import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const APP_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIXTURE_ROOT = path.join(APP_DIR, 'fixtures', 'project');

function pick(env, names) {
  for (const name of names) {
    const value = env[name];
    if (value != null && String(value).trim() !== '') return value;
  }
  return undefined;
}

/** The one outside address the app may also answer on, such as a private reverse-proxy name. Null when unset. */
function publicOrigin(value, label) {
  if (!value) return { publicOrigin: null, publicHosts: [] };
  const m = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::(\d{1,5}))?$/i.exec(value);
  const name = m?.[1].toLowerCase(), port = Number(m?.[2] ?? 443);
  let url = null;
  try { url = new URL(value); } catch { /* reported below */ }
  // url.hostname must match what was typed, so nothing is silently rewritten (127.1 and the like).
  if (!m || !url || url.hostname !== name || port < 1 || port > 65535 || name === 'localhost' || name === '127.0.0.1')
    throw new Error(`${label} must be one https address such as https://name.example or https://name.example:8443, with nothing after it. Got: ${JSON.stringify(value)}`);
  // A browser leaves :443 out of Host; some proxies put it back.
  return port === 443 ? { publicOrigin: `https://${name}`, publicHosts: [name, `${name}:443`] } : { publicOrigin: `https://${name}:${port}`, publicHosts: [`${name}:${port}`] };
}

export function loadConfig(env = process.env) {
  const originValue = pick(env, ['ADE_PUBLIC_ORIGIN', 'WORKBENCH_PUBLIC_ORIGIN']);
  const originLabel = env.ADE_PUBLIC_ORIGIN ? 'ADE_PUBLIC_ORIGIN' : 'WORKBENCH_PUBLIC_ORIGIN';
  const outside = publicOrigin(originValue, originLabel); // first, so a bad value stops everything
  const realRootRaw = pick(env, ['ADE_REAL_ROOT', 'WORKBENCH_REAL_ROOT']);
  const realRoot = realRootRaw ? path.resolve(realRootRaw) : null;
  const root = path.resolve(pick(env, ['ADE_PROJECT_ROOT', 'WORKBENCH_PROJECT_ROOT']) || process.cwd());
  const stateFile = path.resolve(pick(env, ['ADE_STATE', 'WORKBENCH_STATE']) || path.join(APP_DIR, 'checklist.json'));
  const dataDir = path.resolve(pick(env, ['ADE_DATA', 'WORKBENCH_DATA']) || path.join(APP_DIR, 'data'));
  const modelDir = path.resolve(pick(env, ['ADE_MODEL_DIR', 'WORKBENCH_MODEL_DIR']) || path.join(root, 'product-model'));
  fs.mkdirSync(dataDir, { recursive: true });
  const usingDefaultHistory = dataDir === path.join(APP_DIR, 'data') && stateFile === path.join(APP_DIR, 'checklist.json');
  const practice = realRoot
    ? root !== realRoot || !usingDefaultHistory
    : root === FIXTURE_ROOT || !usingDefaultHistory;
  return {
    root, stateFile, dataDir, modelDir, ...outside,
    host: '127.0.0.1',
    port: Number(pick(env, ['PORT']) || 4747),
    claudeBin: pick(env, ['ADE_CLAUDE_BIN', 'WORKBENCH_CLAUDE_BIN']) || 'claude',
    claudeModel: pick(env, ['ADE_CLAUDE_MODEL', 'WORKBENCH_CLAUDE_MODEL']) || 'claude-sonnet-5-6',
    claudeTimeoutMs: Number(pick(env, ['ADE_CLAUDE_TIMEOUT_MS', 'WORKBENCH_CLAUDE_TIMEOUT_MS']) || 180000),
    // Anything other than the named real project with the default history is practice, and is marked so in every record.
    practice,
  };
}
