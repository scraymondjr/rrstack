// The deploy scripts, run for real against throwaway folders. Nothing here needs root or a network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { APP_DIR } from '../lib/config.mjs';
import { snapshot } from './helpers.mjs';

const DEPLOY = path.join(APP_DIR, 'deploy');
const run = (cmd, args, env = {}) => spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', ...env }, timeout: 30000 });
const ok = (cmd, args, env) => { const r = run(cmd, args, env); assert.equal(r.status, 0, `${cmd} ${args.join(' ')}\n${r.stdout}${r.stderr}`); return r.stdout + r.stderr; };
const write = (root, name, text) => { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');

let n = 0;
/** A made-up box project, an empty server folder and a bare repository with the hook installed. */
function world() {
  const dir = path.join(APP_DIR, 'data-test', `deploy-${process.pid}-${++n}`);
  const box = path.join(dir, 'box'), server = path.join(dir, 'server'), repo = path.join(dir, 'repo.git');
  for (const [name, text] of Object.entries({ 'docs/plan.md': 'plan v1\n', 'notes/BRIEF.md': 'brief v1\n', 'plan/P.md': 'p\n', 'workbench/server.mjs': '// app\n', 'workbench/checklist.json': 'box checklist\n', 'workbench/.gitignore': 'data/\n', 'workbench/data/log.jsonl': 'box log\n', 'workbench/start.sh': '#!/bin/sh\n', 'big.zip': 'not sent' })) write(box, name, text);
  fs.chmodSync(path.join(box, 'workbench/start.sh'), 0o755);
  ok('git', ['init', '-q', path.join(box, 'workbench')]); // the workbench has its own repository, as on the box
  fs.mkdirSync(server, { recursive: true });
  ok('git', ['init', '-q', '--bare', '--initial-branch=main', repo]);
  ok('git', ['-C', repo, 'config', 'workbench.worktree', server]);
  fs.copyFileSync(path.join(DEPLOY, 'post-receive'), path.join(repo, 'hooks/post-receive')); fs.chmodSync(path.join(repo, 'hooks/post-receive'), 0o755);
  const sync = (...args) => ok('bash', [path.join(DEPLOY, 'sync-from-box.sh'), '--remote', repo, ...args], { PROJECT_DIR: box, SYNC_GIT_DIR: path.join(dir, 'sync.git') });
  return { dir, box, server, repo, sync };
}

test('a push fills the server, without history, data or stray files', () => {
  const w = world();
  assert.match(w.sync(), /Listed only/);
  assert.deepEqual(fs.readdirSync(w.server), []);
  w.sync('--push');
  assert.deepEqual(Object.keys(snapshot(w.server)).sort(), ['docs/plan.md', 'notes/BRIEF.md', 'plan/P.md', 'workbench/.gitignore', 'workbench/checklist.json', 'workbench/server.mjs', 'workbench/start.sh']);
  assert.ok(fs.statSync(path.join(w.server, 'workbench/start.sh')).mode & 0o100, 'stays runnable');
  assert.match(w.sync('--push'), /Nothing new/);
});

test('the server keeps its checklist, its history and anything changed there', () => {
  const w = world(); w.sync('--push');
  write(w.server, 'workbench/checklist.json', 'server checklist\n');
  write(w.server, 'workbench/data/log.jsonl', 'server decisions\n');
  write(w.server, 'docs/plan.md', 'applied on the server\n');
  write(w.box, 'workbench/checklist.json', 'box checklist v2\n');
  write(w.box, 'docs/plan.md', 'plan v2\n');
  write(w.box, 'notes/BRIEF.md', 'brief v2\n');
  fs.rmSync(path.join(w.box, 'plan/P.md'));
  const out = w.sync('--push');
  assert.match(out, /KEPT the server's docs\/plan\.md/);
  assert.match(out, /left workbench\/checklist\.json alone/);
  assert.equal(read(w.server, 'workbench/checklist.json'), 'server checklist\n');
  assert.equal(read(w.server, 'workbench/data/log.jsonl'), 'server decisions\n');
  assert.equal(read(w.server, 'docs/plan.md'), 'applied on the server\n');
  assert.equal(read(w.server, 'notes/BRIEF.md'), 'brief v2\n');
  assert.equal(fs.existsSync(path.join(w.server, 'plan/P.md')), false, 'an unchanged file removed on the box goes');
  // once the box takes the server's words, the two agree and later changes flow again
  write(w.box, 'docs/plan.md', 'applied on the server\n'); w.sync('--push');
  write(w.box, 'docs/plan.md', 'plan v3\n'); w.sync('--push');
  assert.equal(read(w.server, 'docs/plan.md'), 'plan v3\n');
});

test('a push cannot write data, follow a linked folder out, or deploy another branch', () => {
  const w = world(), clone = path.join(w.dir, 'clone'), outside = path.join(w.dir, 'outside');
  fs.mkdirSync(outside); fs.symlinkSync(outside, path.join(w.server, 'linked'));
  ok('git', ['init', '-q', '--initial-branch=main', clone]);
  for (const [name, text] of [['workbench/data/log.jsonl', 'forged'], ['linked/x.md', 'escape'], ['ok.md', 'fine']]) write(clone, name, text);
  fs.symlinkSync('/etc/passwd', path.join(clone, 'alink'));
  ok('git', ['-C', clone, 'add', '-A']); ok('git', ['-C', clone, '-c', 'user.name=t', '-c', 'user.email=t@invalid', 'commit', '-qm', 'x']);
  assert.match(ok('git', ['-C', clone, 'push', w.repo, 'main:other']), /nothing for branch main/);
  assert.equal(fs.existsSync(path.join(w.server, 'ok.md')), false);
  ok('git', ['-C', clone, 'push', w.repo, 'main']);
  assert.equal(read(w.server, 'ok.md'), 'fine');
  assert.deepEqual(fs.readdirSync(outside), []);
  assert.equal(fs.existsSync(path.join(w.server, 'workbench/data')), false);
  assert.equal(fs.existsSync(path.join(w.server, 'alink')), false);
});

test('the backup holds the history, decisions and documents, and drops old ones', () => {
  const w = world(); w.sync('--push');
  write(w.server, 'workbench/data/log.jsonl', 'server decisions\n');
  const out = path.join(w.dir, 'backups'); write(out, 'workbench-files-2000-01-01.tar.gz', 'old'); write(out, 'unrelated.txt', 'stays');
  const longAgo = new Date(Date.now() - 20 * 86400e3); for (const f of fs.readdirSync(out)) fs.utimesSync(path.join(out, f), longAgo, longAgo);
  ok('bash', [path.join(DEPLOY, 'backup.sh')], { PROJECT_DIR: w.server, REPO_DIR: w.repo, BACKUP_DIR: out });
  const made = fs.readdirSync(out).sort();
  assert.equal(made.length, 3, made.join()); assert.ok(made.includes('unrelated.txt'));
  const bundle = made.find(f => f.endsWith('.bundle')), tar = made.find(f => f.endsWith('.tar.gz'));
  ok('git', ['-C', w.repo, 'bundle', 'verify', path.join(out, bundle)]);
  const listed = ok('tar', ['-tzf', path.join(out, tar)]);
  for (const f of ['workbench/data/log.jsonl', 'workbench/checklist.json', 'docs/plan.md']) assert.ok(listed.includes(f), f);
  assert.equal(fs.statSync(out).mode & 0o777, 0o700);
  for (const f of [bundle, tar]) assert.equal(fs.statSync(path.join(out, f)).mode & 0o777, 0o600);
});

test('bootstrap: dry run shows the plan and changes nothing; help and bad input behave', () => {
  const boot = path.join(DEPLOY, 'bootstrap.sh');
  const out = ok('bash', [boot, '--dry-run']);
  for (const s of ['PasswordAuthentication no', 'PermitRootLogin prohibit-password', 'ufw default deny incoming', 'allow in on tailscale0 to any port 22', 'tailscale up --ssh=false --hostname=ade-workbench', 'tailscale serve --bg --https=443', '# CLAUDE_CODE_OAUTH_TOKEN=', 'ProtectSystem=strict', 'workbench-backup.timer']) assert.ok(out.includes(s), s);
  assert.doesNotMatch(out, /ufw allow (80|443|4747)/);
  assert.doesNotMatch(out, /^\s*[|]?\s*ANTHROPIC_API_KEY=/m);
  assert.ok(out.indexOf('tailscale up') < out.indexOf('ufw delete allow 22/tcp'), 'public SSH closes only after Tailscale');
  assert.match(ok('bash', [boot, '--help']), /Usage/);
  for (const args of [['--nope'], ['--app-user'], ['--app-user', 'root'], ['--app-user', 'a b'], ['--base-dir', 'relative'], ['--base-dir', '/srv/../etc'], ['--claude-version', 'x; rm']]) assert.notEqual(run('bash', [boot, '--dry-run', ...args]).status, 0, args.join(' '));
  if (process.getuid() !== 0) assert.match(run('bash', [boot]).stderr, /Run as root/);
});
