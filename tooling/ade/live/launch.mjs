// Putting a product online, only ever from the owner's press. An agent can ask, and then a card waits for the owner.
// What runs comes from product/product.yaml as committed on the main branch on GitHub, in a clean copy of that commit.
// The app fetches it into a clone of its own, so nothing in the folder people and agents work in can change what runs.
// "Online" means that the product's own address says so. A command that ended well is not enough.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { herdr as realHerdr } from './harness.mjs';
import { looksSecret } from './inventory.mjs';
import { answers, publicUrl } from './live.mjs';

const FRESH = 60_000, NONE = 600_000, WEEK = 7 * 864e5, ACTIVE = ['starting', 'running', 'checking'];
const QUERY = `query($o:String!,$r:String!,$f:String!){repository(owner:$o,name:$r){object(expression:$f){... on Blob{text}} defaultBranchRef{name target{oid ... on Commit{messageHeadline committedDate statusCheckRollup{state}}}}}}`;
const CHECKS = { SUCCESS: 'passed', PENDING: 'running', EXPECTED: 'running', FAILURE: 'failed', ERROR: 'failed' };
const ENV = ['HOME', 'PATH', 'USER', 'LOGNAME', 'LANG', 'TMPDIR', 'SHELL', 'SSH_AUTH_SOCK'], own = (...more) => Object.fromEntries([...ENV, ...more].filter(k => process.env[k]).map(k => [k, process.env[k]])); // nothing else of the app's own reaches git or the command
const run = (cmd, args, ms, env = process.env) => new Promise((ok, no) => execFile(cmd, args, { timeout: ms, maxBuffer: 16e6, env }, (e, out, err) => e ? no(new Error(String(err || e.message).trim().slice(0, 300))) : ok(String(out).trim())));
/** The newest commit of the main branch, whether its checks passed, and its product.yaml, so that only a product with a launch command is ever cloned. GitHub says which branch that is, so nothing on this computer can. */
const newestOn = async (repo, file) => { const [o, r] = repo.split('/'); try { const a = JSON.parse(await run('gh', ['api', 'graphql', '-f', `query=${QUERY}`, '-f', `o=${o}`, '-f', `r=${r}`, '-f', `f=HEAD:${file}`], 15_000)).data.repository, b = a.defaultBranchRef; return { yaml: a.object?.text || '', branch: b.name, commit: b.target.oid, text: b.target.messageHeadline, at: Date.parse(b.target.committedDate), rollup: b.target.statusCheckRollup?.state || '' }; } catch { throw new Error('GitHub did not answer'); } };

/** One line of product.yaml, read as YAML reads it, so that what is shown is what runs. */
function value(y, k) {
  const [m, twice] = y.matchAll(new RegExp(`^${k}:(?:[ \\t]+(.*))?$`, 'gm')), raw = m?.[1]?.trim() || '', bad = () => new Error(`The "${k}" line in product.yaml cannot be read. Write it once, on one line`); let v;
  if (twice || m && /^[ \t]/.test(y.slice(m.index + m[0].length).split('\n').slice(1).find(l => l.trim() && !/^\s*#/.test(l)) || '')) throw bad(); // YAML would join an indented next line to this one
  if (raw[0] === '"') { try { v = JSON.parse(raw.match(/^("(?:[^"\\]|\\.)*")\s*(?:#.*)?$/)[1]); } catch { throw bad(); } }
  else if (raw[0] === "'") { const m = raw.match(/^'((?:[^']|'')*)'\s*(?:#.*)?$/); if (!m) throw bad(); v = m[1].replaceAll("''", "'"); }
  else { v = raw.replace(/(^|\s)#.*$/, '').trim(); if (/^[|>&*!%@`[{]/.test(v)) throw bad(); }
  if (/[\p{C}\p{Zl}\p{Zp}]/u.test(v) || v.length > 500) throw new Error(`The "${k}" line in product.yaml is too long or has hidden characters`);
  return v;
}
/** Plain file paths are long and mixed too, so they are left out of the check. */
const secretIn = s => /(?:token|secret|passw(?:or)?d|\w[_-]key)["']?\s*[:=]\s*["']?[^\s"'$,{}]{6,}|(?:--[\w-]*(?:token|secret|passw(?:or)?d|[_-]key)|\bbearer)\s+["']?(?!\$\()[^\s"']{6,}/i.test(s) || looksSecret(s.replace(/(?<=^|[\s"'(=>])(?:~|\.{0,2})\/[\w./@-]+/g, 'path'));
/** How a product goes online. Null when the file does not say. */
export function launchIn(y) {
  const command = value(y, 'launch'), dir = value(y, 'launch_in'), said = value(y, 'online'), online = publicUrl(said); if (!command) return null;
  if (said && !online) throw new Error('The "online" address in product.yaml is not a public https address');
  if (path.isAbsolute(dir) || dir.split(/[\\/]/).includes('..')) throw new Error('"launch_in" in product.yaml must stay inside the product\'s folder');
  if (secretIn(command.replace(/(?<=[\s=:"])\$(?:\w+|\{\w+\})(?=[\s"';&|)]|$)/g, '$V'))) throw new Error('The launch command seems to hold a key or password. Take it out of product.yaml first');
  return /^on merge$/i.test(command) ? { how: 'merge', command: '', dir: '', online } : { how: 'command', command, dir, online };
}

const HIDDEN = '(hidden: it looks like a secret)', END = 'It stopped with error ';
/** The last lines of a screen, without what looks like a secret, also when the screen broke it over more lines. A screen is at least 40 wide, so a shorter line was not broken. */
const lastLines = (t, n = 12) => { const L = String(t).split('\n').map(l => l.trimEnd()), wide = Math.max(...L.map(l => l.length)), bad = new Set(); L.forEach((l, i) => { if (secretIn(l)) bad.add(i); if (l.length === wide && L[i + 1] && (bad.has(i) ? wide >= 40 : secretIn(l + L[i + 1]))) bad.add(i).add(i + 1); }); return L.map((l, i) => bad.has(i) ? HIDDEN : l.slice(0, 300)).filter(Boolean).slice(-n); };
/** A command that stands still on a line like this seems to be asking something. */
export const seemsToAsk = L => /(?:[?:>]|[[(]\s*y(?:es)?\s*\/\s*no?\s*[\])])$/i.test(L.at(-1) || '') || /\b(?:press (?:enter|return|any key)|type \S+ to)\b/i.test(L.at(-1) || '') || L.slice(-8).some(l => /^\s*❯/.test(l));
// The command is passed whole, never pasted into the script, and how it ended goes to a file, so an app that restarts can still read it. ">|" also writes when the shell's own setup forbids overwriting
const SCRIPT = `: >| "$2"; (trap '' TSTP; eval "$1"); s=$?; printf %s "$s" >| "$2"; echo; [ "$s" = 0 ] && echo "Finished." || echo "${END}$s."; exec "$0" -l`;
const shell = () => /\/(?:zsh|bash)$/.test(process.env.SHELL || '') ? process.env.SHELL : '/bin/zsh';
// No hooks, and the same GitHub sign-in that says what is newest
const GIT = ['-c', 'core.hooksPath=/dev/null', '-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];
const BLANK = { repo: '', commit: '', text: '', checks: '', how: '', command: '', dir: '', address: '', state: 'Unknown', why: '', online: '', since: '', changes: [], count: 0, refuse: '' };

export function makeLaunch(cfg, { herdr = realHerdr, get = fetch, newest = newestOn, from = repo => `https://github.com/${repo}.git`, opened = () => {}, quiet = 6000, giveUp = 15 * 60_000, again = 10_000 } = {}) {
  const file = path.join(cfg.data, 'launches.json'), ends = path.join(cfg.data, 'launches'), clones = path.join(cfg.data, 'launch-repos'), copies = path.join(cfg.data, 'launch-copies'); for (const d of [ends, clones, copies]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  const S = { runs: [], asks: [], ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}) }, kept = new Map(), turns = new Map(), busy = new Set(), still = new Map(), asked = new Map(), came = new Map(); // came: when each product's newest commit was first seen
  const save = () => { S.runs = S.runs.slice(-200); fs.writeFileSync(file + '.new', JSON.stringify(S), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  for (const r of S.runs) if (r.state === 'starting') Object.assign(r, { state: 'failed', ended: Date.now(), unsure: true, note: 'The app stopped while this was starting, so the command may have run. Look in Herdr before you launch again.' });
  const gitOf = repo => (...a) => run('git', [...GIT, `--git-dir=${path.join(clones, repo + '.git')}`, ...a], 600_000, { ...own('XDG_CONFIG_HOME', 'GH_CONFIG_DIR'), GIT_TERMINAL_PROMPT: '0', GIT_NO_REPLACE_OBJECTS: '1' }), active = id => busy.has(id) || S.runs.some(r => r.p === id && ACTIVE.includes(r.state)), last = id => S.runs.findLast(r => r.p === id);
  const within = (git, a, b) => git('merge-base', '--is-ancestor', a, b).then(() => true, () => false);
  /** Get a commit into the app's own clone, straight from GitHub. One at a time for each repo, since products can share one. */
  const bring = (repo, m) => { const git = gitOf(repo), has = () => git('cat-file', '-e', m.commit + '^{commit}'), job = (turns.get(repo) || Promise.resolve()).then(() => has().catch(async () => { fs.mkdirSync(path.join(clones, repo + '.git'), { recursive: true }); await git('init', '-q', '--bare', '--template=', `--object-format=${m.commit.length === 64 ? 'sha256' : 'sha1'}`); await git('config', 'remote.origin.url', from(repo)); await git('fetch', '-q', '--force', '--no-tags', 'origin', `refs/heads/${m.branch}:refs/remotes/origin/${m.branch}`); await has(); })); turns.set(repo, job.catch(() => {})); return job; };

  /** What is newest, what is online, and what is in between. Null when the main branch does not say how the product launches. */
  async function read(p) {
    const file = `${p.sub ? p.sub + '/' : ''}product/product.yaml`, git = gitOf(p.repo), unknown = why => { let y = ''; try { y = fs.readFileSync(path.join(p.dir, 'product/product.yaml'), 'utf8'); } catch { /* no file */ } return /^launch:[ \t]*[^\s#]/m.test(y) ? { ...BLANK, why, refuse: why + '.' } : null; };
    if (!p.repo) return unknown('It is not on GitHub, so there is no main branch to launch from'); if (!/^[\w-]+\/(?!\.+$)[\w.-]+$/.test(p.repo)) return unknown('Its GitHub address cannot be read');
    let m; try { m = await newest(p.repo, file); if (m.yaml !== undefined && !/^launch:/m.test(m.yaml)) return null; await bring(p.repo, m); } catch (e) { return unknown(/^GitHub/.test(e.message) ? e.message : 'The newest version could not be fetched from GitHub'); }
    if (came.get(p.id)?.commit !== m.commit) came.set(p.id, { commit: m.commit, at: came.has(p.id) ? Date.now() : Math.min(m.at, Date.now()) }); const young = Date.now() - came.get(p.id).at < 120_000, x = { ...BLANK, repo: p.repo, commit: m.commit, text: m.text, checks: CHECKS[m.rollup] || (young ? 'running' : 'none') };
    let L; try { L = launchIn(await git('show', `${m.commit}:${file}`).catch(() => '')); } catch (e) { return { ...x, why: e.message, refuse: e.message + '.' }; } if (!L) return null;
    Object.assign(x, { how: L.how, command: L.command, dir: L.dir, address: L.online });
    if (!L.online) x.why = 'product.yaml has no "online" address that says which version is online';
    else {
      const a = await answers(L.online, false, get), full = a.sha && await git('rev-parse', '--verify', '-q', `${a.sha}^{commit}`).catch(() => '');
      if (!a.sha) x.why = a.good ? 'The address does not say which commit is online' : `The address did not say which commit is online. ${a.why}`;
      else if (!full.startsWith(a.sha.toLowerCase()) || !await within(git, full, m.commit)) x.why = `The address shows ${a.commit}, which is not on the main branch`;
      else x.online = full;
    }
    const before = S.runs.findLast(r => r.p === p.id && ['online', 'ended'].includes(r.state))?.commit; x.since = x.online || (before && await within(git, before, m.commit) ? before : '');
    if (x.since) { const all = (await git('log', '--first-parent', '--format=%h%x09%s', `${x.since}..${m.commit}`, ...(p.sub ? ['--', p.sub] : []))).split('\n').filter(Boolean); x.count = all.length; x.changes = all.slice(0, 30).map(l => ({ h: l.split('\t')[0], text: l.split('\t').slice(1).join(' ') })); }
    if (x.online) x.state = x.online === m.commit ? 'Up to date' : 'Behind'; // in a shared repo the count can be 0, because only changes in the product's own folder are counted
    const r = last(p.id); if (r?.state === 'ended' && r.commit === x.online) { Object.assign(r, { state: 'online', note: '' }); save(); }
    x.later = x.checks === 'running' && x.state !== 'Up to date' && x.how === 'command'; // only time stands in the way
    x.refuse = x.how === 'merge' ? 'It goes online by itself when you merge.' : x.state === 'Up to date' ? 'The newest version is already online.' : x.checks === 'failed' ? 'The checks of the newest version failed.' : x.later ? m.rollup ? 'The checks of the newest version are still running.' : 'The newest version came in under 2 minutes ago, and its checks have not shown up yet.' : '';
    return x;
  }
  async function look(p, fresh = false) {
    let k = kept.get(p.id); if (fresh || !k || Date.now() - k.at > FRESH) kept.set(p.id, k = { at: Date.now(), job: read(p) }); let x; try { x = await k.job; if (!x) k.at = Math.max(k.at, Date.now() + NONE - FRESH); /* dated ahead, so that a product without a launch command is asked about every 10 minutes, not every minute */ } catch (e) { kept.delete(p.id); console.error(e); x = { ...BLANK, why: 'The repo could not be read', refuse: 'The repo could not be read.' }; }
    const r = last(p.id); return x && { ...x, wasRepo: r?.repo && x.repo && r.repo !== x.repo ? r.repo : '', was: r && x.command && (r.command !== x.command || r.dir !== x.dir) ? r.command + (r.dir ? `, in ${r.dir}` : '') : '', ...(active(p.id) && { refuse: 'A launch of it is already running.', later: false }) };
  }
  const over = (r, state, note, lines = []) => { Object.assign(r, { state, note, lines, waiting: '', ended: Date.now() }); still.delete(r.id); asked.delete(r.id); if (!r.unsure) fs.rmSync(path.join(ends, r.id), { force: true }); kept.delete(r.p); };

  /** The owner's press. `seen` is what the card showed: anything else now on the main branch is refused. */
  async function start(p, seen, by = 'You') {
    if (active(p.id)) throw new Error('A launch of it is already running.'); busy.add(p.id);
    try {
      kept.delete(p.id); const x = await read(p), git = gitOf(p.repo); if (!x) throw new Error('Its main branch has no launch command in product/product.yaml.'); if (!x.commit) throw new Error(x.refuse);
      if (seen && seen.repo !== x.repo) throw new Error(`The GitHub repo changed since you looked. It is ${x.repo} now. Check it, then press again.`);
      if (seen?.commit !== x.commit) throw new Error(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(seen?.commit) && await within(git, seen.commit, x.commit) ? 'A newer version came in since you looked. Check what goes online now, then press again.' : 'That commit is not on the main branch.');
      if (x.refuse) throw new Error(x.refuse);
      if (seen.command !== x.command || seen.dir !== x.dir) throw new Error('The launch command changed since you looked. Check it, then press again.');
      const id = crypto.randomBytes(5).toString('hex'), old = S.runs.filter(o => o.p === p.id && o.copy && /^[0-9a-f]{10}$/.test(o.id) && (!o.unsure || ended(o) || Date.now() - o.ended > WEEK)), r = { id, p: p.id, by, at: Date.now(), repo: x.repo, commit: x.commit, text: x.text, command: x.command, dir: x.dir, address: x.address, state: 'starting', note: '', waiting: '', lines: [], copy: path.join(copies, id) };
      S.runs.push(r); save();
      try {
        for (const o of old) await fs.promises.rm(path.join(copies, o.id), { recursive: true, force: true }).then(() => { delete o.copy; fs.rmSync(path.join(ends, o.id), { force: true }); }, () => {}); await git('worktree', 'prune'); // the path comes from the ID, so only the app's own copies can go
        await git('worktree', 'add', '-q', '--detach', r.copy, r.commit);
        const top = fs.realpathSync(path.join(r.copy, p.sub || '')); let at; try { at = fs.realpathSync(path.join(top, r.dir)); } catch { throw new Error(`There is no folder "${r.dir}" in that version.`); } if (at !== top && !at.startsWith(top + path.sep)) throw new Error('"launch_in" leads outside the product\'s folder.');
        r.terminal = await herdr.start(['/usr/bin/env', '-i', ...Object.entries(own()).map(([k, v]) => `${k}=${v}`), 'TERM=xterm-256color', 'COLORTERM=truecolor', shell(), '-lic', SCRIPT, shell(), r.command, path.join(ends, id)], at, `launch-${id}`);
      } catch (e) {
        await new Promise(ok => setTimeout(ok, 1000)); r.unsure = fs.existsSync(path.join(ends, id)); // the command leaves this file as its first act, so Herdr may have failed only in its answer
        over(r, 'failed', r.unsure ? `Herdr did not answer, but the command did start. Look in Herdr before you launch again. ${e.message}` : `It could not start. ${e.message}`); save(); throw new Error(r.note);
      }
      r.state = 'running'; S.asks = S.asks.filter(a => a.p !== p.id); try { save(); opened(r.terminal, p.id, `Launch ${p.name}`); } catch (e) { console.error(`A launch runs, but it could not be written down: ${e.message}`); }
      return 'Started.';
    } finally { busy.delete(p.id); }
  }
  const ended = r => { try { return fs.readFileSync(path.join(ends, r.id), 'utf8'); } catch { return ''; } };
  async function follow(r) {
    if (r.state === 'running') {
      let code = ended(r), t = null;
      if (!code) { t = await herdr.get(r.terminal).catch(e => /no terminal/.test(e.message) ? { state: 'gone' } : null); if (!t) return; if (t.state !== 'live' && !(code = ended(r))) return over(r, 'failed', 'Its terminal closed before the command finished.'); }
      const screen = await herdr.read(r.terminal, 60).catch(() => '');
      if (!code) {
        const was = still.get(r.id), now = was?.screen === screen ? was : { screen, at: Date.now() }, L = lastLines(screen), calm = Date.now() - now.at; still.set(r.id, now);
        r.waiting = t.status?.state === 'blocked' || calm >= quiet && seemsToAsk(L) ? L.at(-1) || 'It asks something' : calm > 120_000 ? 'Nothing new on its screen for 2 minutes' : ''; return;
      }
      if (code !== '0') return over(r, 'failed', `The command stopped with error ${code}.`, lastLines(screen.includes(END) ? screen.slice(0, screen.lastIndexOf(END)) : screen));
      if (!r.address) return over(r, 'ended', 'The command finished. product.yaml has no "online" address, so nothing confirms that it is online.');
      Object.assign(r, { state: 'checking', waiting: '', done: Date.now(), note: 'The command finished. Checking the address.' });
    }
    if (Date.now() - (asked.get(r.id) || 0) < again) return; asked.set(r.id, Date.now());
    const a = await answers(r.address, false, get); if (a.sha && r.commit.startsWith(a.sha)) return over(r, 'online', '');
    r.note = `The command finished, but the address ${a.sha ? `still shows ${a.commit}` : `does not say which version is online. ${a.why}`}.`; if (Date.now() - r.done > giveUp) over(r, 'ended', r.note);
  }
  let watching = false;
  return {
    look, start,
    /** How each launch is doing. What is known is on disk, so a restart goes on from there. */
    async watch() { if (watching) return; watching = true; try { for (const r of S.runs.filter(x => ['running', 'checking'].includes(x.state))) { const was = JSON.stringify(r); try { await follow(r); } catch (e) { console.error(`Could not follow a launch: ${e.message}`); } if (JSON.stringify(r) !== was) save(); } } finally { watching = false; } },
    /** For agents: throws when there is nothing for the owner to press. It never starts anything. */
    async ready(p) { const x = await look(p, true); if (!x) throw new Error(`${p.name} has no launch command in product/product.yaml on its main branch.`); if (x.refuse && !x.later) throw new Error(x.refuse); return x; },
    async ask(p, by, from = {}) { const x = await this.ready(p); if (!S.asks.some(a => a.p === p.id)) { S.asks.push({ id: crypto.randomBytes(5).toString('hex'), p: p.id, by, from, at: Date.now() }); save(); } return `The owner now sees a card to launch ${p.name} (${x.commit.slice(0, 7)}) under Needs you. Nothing starts until they press it.${x.later ? ' Its checks must pass first.' : ''}`; },
    asked: id => S.asks.find(a => a.id === id), asker: id => S.asks.find(a => a.id === id)?.by, drop(id) { S.asks = S.asks.filter(a => a.id !== id); save(); },
    /** What a terminal showed is left out unless `all`. */
    view: (all = true) => ({ runs: S.runs.slice(-60).map(({ copy, address, done, unsure, ...r }) => all ? r : { ...r, lines: [], waiting: r.waiting && 'see its terminal' }), asks: S.asks }),
  };
}
