// Removes finished copies of a repo (git worktrees) while the app is open. Agents make one for each task and nothing else clears them.
// A copy goes only when everything in it is also somewhere else and nobody uses it. Whatever cannot be read keeps it.
// Git is never told to force a removal, and branches are never deleted.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { LSOF } from './outside.mjs';
import { contents, copiesIn, short } from './sources.mjs';

const DAY = 864e5, UNDERWAY = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'rebase-merge', 'rebase-apply', 'sequencer', 'index.lock', 'HEAD.lock'];
const TOUCHED = ['HEAD', 'index', 'logs/HEAD', 'ORIG_HEAD', 'FETCH_HEAD', 'COMMIT_EDITMSG']; // not "gitdir": git itself rewrites that one every day
// In a folder that can be made again, these still may not be: databases, keys, settings with secrets, saved data, and another repo
const DATA = /^(?:\.git|\.envrc|\.env(?:\..*)?|\.dev\.vars.*|\.npmrc|\.netrc|\.pypirc|id_(?:rsa|dsa|ecdsa|ed25519)|(?:credentials|service-?account).*\.json|.*\.(?:env|pem|key|p8|p12|pfx|ppk|jks|keystore|kdbx|(?:db3?|sqlite3?|s3db|duckdb|mdb|rdb|realm)(?:-\w+)?|sql|dump|bak|backup|csv|tsv|jsonl|ndjson|parquet|xlsx?))$/i;
const PACKAGE = /^(?:.*\/)?node_modules\/(?:@[^/]+\/)?[^/.@][^/]*(?=\/)/, PYTHON = /^(?:.*\/)?site-packages(?=\/)/;
const run = (cmd, args, timeout = 30_000) => new Promise((ok, no) => execFile(cmd, args, { timeout, maxBuffer: 64e6, env: { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0' } }, (e, out, err) => e ? no(Object.assign(new Error(String(err || e.message).trim().split('\n')[0].slice(0, 200)), { out, killed: e.killed || !!e.signal })) : ok(out)));
const real = f => { try { return fs.realpathSync.native(f); } catch { return f; } }, within = (f, dir) => f === dir || f.startsWith(dir + path.sep), q = s => `'${s.replaceAll("'", "'\\''")}'`;

/** Every file and folder that programs have open. Null when it cannot be read, or when this app or the listing program itself, among the last to start, is missing from it. */
async function programs([cmd, ms]) {
  const out = await run(cmd, ['-nP', '-w', '-FpcRn'], ms).catch(e => e.killed ? '' : e.out || ''), L = []; let pid = 0, up = 0, name = ''; // it also fails when only some programs cannot be read
  for (const l of out.split('\n')) if (l[0] === 'p') pid = +l.slice(1); else if (l[0] === 'R') up = +l.slice(1); else if (l[0] === 'c') name = l.slice(1); else if (l[0] === 'n' && l[1] === '/') L.push({ pid, up, name, file: l.slice(1) });
  return out.endsWith('\n') && L.some(x => x.pid === process.pid) && L.some(x => x.name === 'lsof' && x.up === process.pid) ? L.filter(x => !(x.name === 'git' && x.up === process.pid)) : null; // the app's own look at a copy is not someone using it
}
/** Whether an installer put a file there, so that it can do so again. Python keeps a list of what it installed, with a checksum of each file. In `node_modules`, the file is as old as its package: not written, moved or copied there over a minute after the package's own package.json. */
function installed(dir, f) {
  const at = f.match(PYTHON)?.[0], pack = f.match(PACKAGE)?.[0];
  if (at && at.length > (pack || '').length) { const site = path.join(dir, at), line = `\n${f.slice(at.length + 1)},sha256=${crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('base64url')},`; return fs.readdirSync(site).some(n => /\.dist-info$/.test(n) && fs.existsSync(path.join(site, n, 'RECORD')) && ('\n' + fs.readFileSync(path.join(site, n, 'RECORD'), 'utf8')).includes(line)); }
  const own = pack && path.join(dir, pack, 'package.json'); if (!own || !fs.existsSync(own)) return false;
  const a = fs.lstatSync(own), b = fs.lstatSync(path.join(dir, f)); return b.mtimeMs <= a.mtimeMs + 60_000 && b.ctimeMs <= a.ctimeMs + 60_000;
}
/** What is slow to find out about a copy: its size, when anything in it last changed, a change git was told not to report, and data in folders that can otherwise be made again. */
async function facts(c, most) { return read(c, most).catch(() => { throw new Error('Not everything in it could be read.'); }); }
async function read({ dir }, most) {
  const files = (await run('git', ['-C', dir, 'ls-files', '-v', '-z'])).split('\0').filter(Boolean), hidden = files.find(l => /^[a-zS] /.test(l) && fs.existsSync(path.join(dir, l.slice(2))))?.slice(2) || '', tracked = new Set(files.map(l => l.slice(2))), named = new Map(); for (const f of tracked) named.set(path.basename(f), [...named.get(path.basename(f)) || [], f]);
  const same = (f, size) => (named.get(path.basename(f)) || []).some(t => { const g = path.join(dir, t); return fs.existsSync(g) && fs.lstatSync(g).isFile() && fs.statSync(g).size === size && fs.readFileSync(g).equals(fs.readFileSync(path.join(dir, f))); }); // a build copied it from a file that is in a commit
  let bytes = 0, newest = fs.statSync(dir).mtimeMs, n = 0; const data = [], end = Date.now() + 120_000;
  const dirs = [dir]; for (const d of dirs) for (const name of await fs.promises.readdir(d)) {
    if (++n > most || Date.now() > end) throw new Error('Too much to look at'); const f = path.join(d, name), s = await fs.promises.lstat(f), at = path.relative(dir, f); newest = Math.max(newest, s.mtimeMs); if (s.isDirectory()) dirs.push(f); else if (s.nlink === 1) bytes += s.blocks * 512; // a file shared with another folder frees nothing
    if (DATA.test(name) && at !== '.git' && !tracked.has(at) && !(s.isFile() && (installed(dir, at) || same(at, s.size)))) data.push(at);
  }
  return { hidden, bytes, newest, data };
}
const touched = git => Math.max(...TOUCHED.map(f => path.join(git, f)).filter(f => fs.existsSync(f)).map(f => fs.statSync(f).mtimeMs)), holding = (L, more = 0) => `It holds ${[...L, ...(more ? [`${more} more`] : [])].join(', ')}, which no commit has.`;

export function makeCopies(cfg, { sources, drive, lsof = [LSOF, 30_000], most = 400_000 }) { // most: how many files and folders a copy can have and still be looked through
  const file = path.join(cfg.data, 'copies.json'); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 });
  const S = { seen: {}, kept: {}, keep: [], removed: [], ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}) }; // seen: when each copy was first found finished, and at which commit
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(S), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  const finished = x => x && !x.main && ['done', 'holds'].includes(x.state), place = p => path.join(real(p.repoDir), '.worktrees'), chatsNow = () => sources.chatFolders().then(L => L.map(real), () => null);

  /** Why a finished copy stays, or null when it can go. With `f`, nothing here waits, so what was just read still holds. */
  async function why(p, x, L, open, f) {
    const c = x.copy, dir = real(c.dir), seen = S.seen[c.dir], since = seen?.sha === x.sha ? seen.at : Date.now(), wait = t => t + DAY > Date.now() && { why: '', until: t + DAY };
    if (S.keep.includes(c.dir)) return { why: '' };
    if (x.state === 'holds') return { why: holding(x.holds, x.more) };
    if (!dir.startsWith(real(place(p)) + path.sep)) return { why: 'It is not in the folder where agents make copies.' };
    if (c.locked) return { why: 'It is locked.' };
    if (L.some(y => y !== x && within(y.copy.dir, c.dir))) return { why: 'Another copy is inside it.' };
    if (drive.uses(c.dir) || within(real(import.meta.dirname), dir) || within(real(cfg.data), dir) || within(dir, real(cfg.data))) return { why: 'The ADE uses it.' };
    if (UNDERWAY.some(n => fs.existsSync(path.join(c.git, n)))) return { why: 'Git is in the middle of something there, such as a merge or rebase.' };
    if (!open.files || /[^ -~]|\\/.test(dir)) return { why: 'The ADE could not read which programs have it open.' }; // such names are not listed as they are
    if (!open.chats) return { why: 'The ADE could not read where your open chats work.' };
    if (open.chats.some(d => within(d, dir))) return { why: 'An open chat works there.' };
    const user = open.files.find(o => within(o.file, dir)); if (user) return { why: `A program has it open: ${user.name}.` };
    if (wait(since)) return wait(since);
    f ||= await facts(c, most); if (f.data.length) return { why: holding(f.data.slice(0, 5), Math.max(0, f.data.length - 5)) }; if (f.hidden) return { why: `Git was told not to report changes to ${f.hidden}.` };
    return wait(Math.max(f.newest, touched(c.git))) || null;
  }
  /** Ask the repo's online copy for its branches, once in each look at a repo. What it said counts for 5 minutes. */
  const fetched = async (p, A) => { await (A.job ||= (A.online ? run('git', ['-C', p.repoDir, 'fetch', '-q', '--prune', 'origin'], 120_000) : Promise.resolve()).then(() => { A.at = Date.now(); }, () => { throw new Error(`${p.repo ? 'GitHub' : 'The repo\'s online copy'} could not be asked if its work is still there.`); })); return Date.now() - A.at < 300_000; }; // a branch deleted there can still be remembered here
  /** Ask GitHub first. Then check everything here again, from the slowest answer to the quickest, with the programs that have it open last, and remove the copy. Returns why it stayed, or null. */
  async function remove(p, { copy }, A) {
    if (!await fetched(p, A)) return { why: '' }; const chats = await chatsNow(), { L, repo } = await copiesIn(p, A.G), x = L.find(y => y.copy.dir === copy.dir);
    if (!finished(x)) return { why: 'It changed just now.' }; if (x.state === 'holds') return { why: holding(x.holds, x.more) };
    const f = await facts(x.copy, most), now = await contents(copy.dir), no = await why(p, x, L, { chats, files: await programs(lsof) }, f); if (no) return no; if (!now || now.changed.length || now.holds.length) return { why: 'It changed just now.' };
    await run('git', ['-C', p.repoDir, 'worktree', 'remove', copy.dir], 0).catch(e => { throw new Error(`Git did not remove it: ${e.message}`); }); // no time limit: stopping halfway would leave half a copy
    const git = `git -C ${q(p.repoDir)}`, { branch } = x.copy; delete S.seen[copy.dir];
    S.removed = [{ p: p.id, title: x.title, dir: copy.dir, at: Date.now(), bytes: f.bytes, back: branch ? `${git} worktree add ${q(copy.dir)} ${q(branch)}` : `${repo ? `${git} fetch origin ${x.sha} && ` : ''}${git} worktree add --detach ${q(copy.dir)} ${x.sha}` }, ...S.removed].slice(0, 50); save(); sources.forget(); return null;
  }
  /** Forget a copy whose folder is already gone, when its commits are safe. */
  async function prune(p, { copy }, A) {
    if (!await fetched(p, A)) return; const x = (await copiesIn(p, A.G)).L.find(y => y.copy.dir === copy.dir);
    if (x?.copy.gone && !x.state && !fs.existsSync(copy.dir)) { await run('git', ['-C', p.repoDir, 'worktree', 'remove', copy.dir]); sources.forget(); }
  }
  let busy = false;
  return {
    async tick() {
      if (busy) return; busy = true;
      try {
        const products = (await sources.state()).products.filter(p => !p.sub), open = { files: await programs(lsof), chats: await chatsNow() }; // the copies of a company's repo are shared by its products
        for (const [dir, k] of Object.entries(S.kept)) if (!products.some(p => p.id === k.p)) delete S.kept[dir];
        for (const p of products) try {
          const A = await copiesIn(p), { L } = A, kept = {};
          for (const x of L.filter(y => !y.main && y.copy.gone && !y.state && fs.existsSync(place(p)) && [place(p), path.join(p.repoDir, '.worktrees')].some(d => y.copy.dir.startsWith(d + path.sep)))) await prune(p, x, A).catch(e => console.error(`Could not forget ${x.dir}: ${e.message}`));
          for (const x of L.filter(finished)) {
            const { dir } = x.copy; if (S.seen[dir]?.sha !== x.sha) S.seen[dir] = { sha: x.sha, at: Date.now(), p: p.id };
            const no = await why(p, x, L, open).then(w => w || remove(p, x, A)).catch(e => ({ why: e.message })); if (no) kept[dir] = { p: p.id, title: x.title, ...no };
          }
          const here = new Set(L.map(x => x.copy.dir)); for (const [dir, s] of Object.entries(S.seen)) if (s.p === p.id && !here.has(dir)) delete S.seen[dir];
          S.kept = { ...Object.fromEntries(Object.entries(S.kept).filter(([, k]) => k.p !== p.id)), ...kept }; save();
        } catch (e) { console.error(`Could not look at the copies of ${p.name}: ${e.message}`); }
      } finally { busy = false; }
    },
    /** Keep a copy for good, or stop keeping it. */
    keep(dir, on) {
      const at = Object.keys(S.kept).find(d => short(d) === dir); if (!at) throw new Error('That copy is not in the list any more.');
      S.keep = S.keep.filter(d => d !== at); if (on) S.keep.push(at); save();
    },
    view: () => ({ kept: Object.entries(S.kept).map(([dir, k]) => ({ ...k, why: k.why || (k.until ? '' : 'It will be checked again soon.'), ...(S.keep.includes(dir) && { why: 'You chose to keep it.', until: 0, keep: true }), dir: short(dir) })), removed: S.removed.map(r => ({ ...r, dir: short(r.dir) })) }),
  };
}
