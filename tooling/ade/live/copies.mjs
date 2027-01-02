// Removes finished copies of a repo (git worktrees) while the app is open. Agents make one for each task and nothing else clears them.
// A copy goes only when everything in it is also somewhere else and nobody uses it. Whatever cannot be read keeps it.
// Git is never told to force a removal, and branches are never deleted.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { LSOF } from './outside.mjs';
import { contents, copiesIn, short } from './sources.mjs';

const DAY = 864e5, UNDERWAY = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'rebase-merge', 'rebase-apply', 'sequencer', 'index.lock', 'HEAD.lock'];
const TOUCHED = ['HEAD', 'index', 'logs/HEAD', 'ORIG_HEAD', 'FETCH_HEAD', 'COMMIT_EDITMSG']; // not "gitdir": git itself rewrites that one every day
const run = (cmd, args, timeout = 30_000) => new Promise((ok, no) => execFile(cmd, args, { timeout, maxBuffer: 64e6, env: { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0' } }, (e, out, err) => e ? no(Object.assign(new Error(String(err || e.message).trim().split('\n')[0].slice(0, 200)), { out, killed: e.killed })) : ok(out)));
const real = f => { try { return fs.realpathSync.native(f); } catch { return f; } }, within = (f, dir) => f === dir || f.startsWith(dir + path.sep), q = s => `'${s.replaceAll("'", "'\\''")}'`;

/** Every file and folder that programs have open. Null when it cannot be read. */
async function programs() {
  const out = await run(LSOF, ['-nP', '-w', '-FpcRn']).catch(e => e.killed ? '' : e.out || ''), L = []; let pid = 0, up = 0, name = ''; // it also fails when only some programs cannot be read
  for (const l of out.split('\n')) if (l[0] === 'p') pid = +l.slice(1); else if (l[0] === 'R') up = +l.slice(1); else if (l[0] === 'c') name = l.slice(1); else if (l[0] === 'n' && l[1] === '/') L.push({ pid, up, name, file: l.slice(1) });
  return L.some(x => x.pid === process.pid) ? L.filter(x => !(x.name === 'git' && x.up === process.pid)) : null; // the app's own look at a copy is not someone using it
}
/** What is slow to find out about a copy: its size, when anything in it last changed, and a change git was told not to report. */
async function facts(c) { return read(c).catch(() => { throw new Error('Not everything in it could be read.'); }); }
async function read({ dir, git }) {
  const hidden = (await run('git', ['-C', dir, 'ls-files', '-v', '-z'])).split('\0').find(l => /^[a-zS] /.test(l) && fs.existsSync(path.join(dir, l.slice(2))))?.slice(2) || '';
  let bytes = 0, newest = Math.max(fs.statSync(dir).mtimeMs, ...TOUCHED.map(f => path.join(git, f)).filter(f => fs.existsSync(f)).map(f => fs.statSync(f).mtimeMs));
  const dirs = [dir]; for (const d of dirs) for (const n of await fs.promises.readdir(d)) { const f = path.join(d, n), s = await fs.promises.lstat(f); newest = Math.max(newest, s.mtimeMs); if (s.isDirectory()) dirs.push(f); else if (s.nlink === 1) bytes += s.blocks * 512; } // a file shared with another folder frees nothing
  return { hidden, bytes, newest };
}

export function makeCopies(cfg, { sources, drive }) {
  const file = path.join(cfg.data, 'copies.json'); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 });
  const S = { seen: {}, kept: {}, keep: [], removed: [], ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}) }; // seen: when each copy was first found finished, and at which commit
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(S), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  const finished = x => x && !x.main && ['done', 'holds'].includes(x.state), place = p => path.join(real(p.repoDir), '.worktrees');
  const openNow = async () => ({ files: await programs(), chats: await sources.chatFolders().then(L => L.map(real), () => null) });

  /** Why a finished copy stays, or null when it can go. With `f`, nothing here waits, so what was just read still holds. */
  async function why(p, x, L, open, f) {
    const c = x.copy, dir = real(c.dir), seen = S.seen[c.dir], since = seen?.sha === x.sha ? seen.at : Date.now(), wait = t => t + DAY > Date.now() && { why: '', until: t + DAY };
    if (S.keep.includes(c.dir)) return { why: '' };
    if (x.state === 'holds') return { why: `It holds ${[...x.holds, ...(x.more ? [`${x.more} more`] : [])].join(', ')}, which no commit has.` };
    if (!dir.startsWith(real(place(p)) + path.sep)) return { why: 'It is not in the folder where agents make copies.' };
    if (c.locked) return { why: 'It is locked.' };
    if (L.some(y => y !== x && within(y.copy.dir, c.dir))) return { why: 'Another copy is inside it.' };
    if (drive.uses(c.dir) || within(real(import.meta.dirname), dir) || within(real(cfg.data), dir)) return { why: 'The ADE uses it.' };
    if (UNDERWAY.some(n => fs.existsSync(path.join(c.git, n)))) return { why: 'Git is in the middle of something there, such as a merge or rebase.' };
    if (!open.files || /[^ -~]|\\/.test(dir)) return { why: 'The ADE could not read which programs have it open.' }; // such names are not listed as they are
    if (!open.chats) return { why: 'The ADE could not read where your open chats work.' };
    if (open.chats.some(d => within(d, dir))) return { why: 'An open chat works there.' };
    const user = open.files.find(o => within(o.file, dir)); if (user) return { why: `A program has it open: ${user.name}.` };
    if (wait(since)) return wait(since);
    f ||= await facts(c); if (f.hidden) return { why: `Git was told not to report changes to ${f.hidden}.` };
    return wait(f.newest) || null;
  }
  const fetched = (p, online) => online && run('git', ['-C', p.repoDir, 'fetch', '-q', '--prune', 'origin'], 120_000).catch(() => { throw new Error(`${p.repo ? 'GitHub' : 'The repo\'s online copy'} could not be asked if its work is still there.`); }); // a branch deleted there can still be remembered here
  /** Check everything again, from the slowest answer to the quickest, and remove the copy. Returns why it stayed, or null. */
  async function remove(p, { copy }, online) {
    await fetched(p, online); const f = await facts(copy), open = await openNow(), { L, repo } = await copiesIn(p), x = L.find(y => y.copy.dir === copy.dir);
    if (!finished(x)) return { why: 'It changed just now.' }; const no = await why(p, x, L, open, f); if (no) return no;
    const now = await contents(copy.dir); if (!now || now.changed.length || now.holds.length || S.keep.includes(copy.dir)) return { why: 'It changed just now.' };
    await run('git', ['-C', p.repoDir, 'worktree', 'remove', copy.dir], 0).catch(e => { throw new Error(`Git did not remove it: ${e.message}`); }); // no time limit: stopping halfway would leave half a copy
    const git = `git -C ${q(p.repoDir)}`, { branch } = x.copy; delete S.seen[copy.dir];
    S.removed = [{ p: p.id, title: x.title, dir: copy.dir, at: Date.now(), bytes: f.bytes, back: branch ? `${git} worktree add ${q(copy.dir)} ${q(branch)}` : `${repo ? `${git} fetch origin ${x.sha} && ` : ''}${git} worktree add --detach ${q(copy.dir)} ${x.sha}` }, ...S.removed].slice(0, 50); save(); sources.forget(); return null;
  }
  /** Forget a copy whose folder is already gone, when its commits are safe. */
  async function prune(p, { copy }, online) {
    await fetched(p, online); const x = (await copiesIn(p)).L.find(y => y.copy.dir === copy.dir);
    if (x?.copy.gone && !x.state && !fs.existsSync(copy.dir)) { await run('git', ['-C', p.repoDir, 'worktree', 'remove', copy.dir]); sources.forget(); }
  }
  let busy = false;
  return {
    async tick() {
      if (busy) return; busy = true;
      try {
        const products = (await sources.state()).products.filter(p => !p.sub), open = await openNow(); // the copies of a company's repo are shared by its products
        for (const [dir, k] of Object.entries(S.kept)) if (!products.some(p => p.id === k.p)) delete S.kept[dir];
        for (const p of products) try {
          const { L, online } = await copiesIn(p), kept = {};
          for (const x of L.filter(y => !y.main && y.copy.gone && !y.state && fs.existsSync(place(p)) && [place(p), path.join(p.repoDir, '.worktrees')].some(d => y.copy.dir.startsWith(d + path.sep)))) await prune(p, x, online).catch(e => console.error(`Could not forget ${x.dir}: ${e.message}`));
          for (const x of L.filter(finished)) {
            const { dir } = x.copy; if (S.seen[dir]?.sha !== x.sha) S.seen[dir] = { sha: x.sha, at: Date.now(), p: p.id };
            const no = await why(p, x, L, open).then(w => w || remove(p, x, online)).catch(e => ({ why: e.message })); if (no) kept[dir] = { p: p.id, title: x.title, ...no };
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
