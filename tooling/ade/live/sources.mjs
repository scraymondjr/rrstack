// Reads what already exists on this computer. Nothing here writes, and nothing is made up:
// when a source has no answer, the field is empty and the page says so.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { publicUrl, resultOf } from './live.mjs';
import { looksLikeSteps } from './guides.mjs';
import { entry, join, link, plain } from './decisions.mjs';
import os from 'node:os';

const run = promisify(execFile);
const HOME = os.homedir();
const DAY = 86_400_000;

export function loadConfig(file = process.env.ADE_LIVE_CONFIG || path.join(HOME, '.config/ade/live.json')) {
  let own = {};
  if (fs.existsSync(file)) own = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    root: path.join(HOME, 'Code'), // where the repos are
    topicsDb: '',                  // optional SQLite file of past chats, split into topics
    chats: path.join(HOME, '.claude/projects'),
    companies: {},                 // repo folder -> company name
    chatFolders: {},               // chat folder -> product ID, when the folder does not say
    cloudOwners: [], cloudTask: 'cloud-task', stepsADay: 3, leadStepsADay: 12, atOnce: 3, worker: 'claude|sonnet', harnesses: [], // agents working on their own
    data: path.join(HOME, '.local/share/ade-live'), // the chief of staff's messages
    claude: 'claude', chiefModel: 'sonnet', digestModel: 'haiku',
    activeDays: 45, hide: [], names: {},
    ...own,
  };
}

const problems = new Map(); // source name -> what went wrong, shown on the page
export async function out(cmd, args, opts = {}) {
  try { return (await run(cmd, args, { maxBuffer: 64e6, timeout: 25_000, ...opts })).stdout; }
  catch (e) { return opts.must ? Promise.reject(e) : ''; }
}
const attempt = async (name, fn, empty) => {
  try { const v = await fn(); problems.delete(name); return v; }
  catch (e) { problems.set(name, String(e.stderr || e.message).trim().split('\n')[0].slice(0, 200)); return empty; }
};
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
/** A folder as the page shows it. */
export const short = dir => dir.replace(HOME + path.sep, '~/');
const slugOf = p => p.replace(/[^A-Za-z0-9]/g, '-'); // how Claude Code names its chat folders

// ---------- products: one per repo with recent commits
// A repo listed in `companies` is not a product. Each folder in its products/ is one.
export async function findRepos(cfg) {
  const dirs = fs.readdirSync(cfg.root, { withFileTypes: true })
    .filter(d => d.isDirectory() && !cfg.hide.includes(d.name) && fs.existsSync(path.join(cfg.root, d.name, '.git')));
  const found = await Promise.all(dirs.flatMap(d => {
    const repoDir = path.join(cfg.root, d.name), inside = path.join(repoDir, 'products');
    const subs = !cfg.companies[d.name] ? [''] : fs.readdirSync(inside, { withFileTypes: true }).filter(x => x.isDirectory() && !cfg.hide.includes(`${d.name}/${x.name}`)).map(x => x.name);
    return subs.map(async s => {
      const id = s ? `${d.name}/${s}` : d.name, sub = s && `products/${s}`;
      const last = +(await out('git', ['-C', repoDir, 'log', '--all', '-1', '--format=%ct', ...(s ? ['--', sub] : [])])) * 1000;
      return { id, name: cfg.names[id] || top(read(path.join(repoDir, sub, 'product/product.yaml')), 'name') || (s ? s[0].toUpperCase() + s.slice(1).replace(/-/g, ' ') : id), dir: path.join(repoDir, sub), repoDir, sub, company: s ? d.name : '', last };
    });
  }));
  return found.filter(p => p.company || p.last > Date.now() - cfg.activeDays * DAY).sort((a, b) => b.last - a.last);
}

function about(dir) {
  const lines = read(path.join(dir, 'README.md')).split('\n');
  const start = lines.findIndex(l => /^# /.test(l));
  const first = lines.slice(start + 1).join('\n').split(/\n\s*\n/).map(s => s.trim())
    .find(s => s && !/^([#!<|>\-*`[]|\d+\.)/.test(s) && s.length > 30);
  return plain(first || '').slice(0, 240);
}

// ---------- milestones and use cases, from a product/ folder
const bare = (s = '') => { const q = s.trim().match(/^(['"])(.*?)\1\s*(#.*)?$/); return q ? q[2] : s.replace(/(^|\s)#.*$/, '').trim(); }; // a value without its quotes or the comment after it
const top = (text, key) => bare((text.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm')) || [])[1]);
/** Every use case, each with the milestone that will deliver it, if any. Milestones hold the same use cases. Where a use case's own file and the milestones file disagree, `clash` says so and no milestone is chosen. */
export function productModel(dir) {
  const base = path.join(dir, 'product'), text = read(path.join(base, 'milestones.md'));
  const folder = path.join(base, 'functional/use-cases'), cases = {}, specs = path.join(base, 'functional/specs'), needs = {};
  if (fs.existsSync(specs)) for (const f of fs.readdirSync(specs)) if (/^[A-Z]+-\d+\b.*\.md$/.test(f)) needs[/^[A-Z]+-\d+/.exec(f)[0]] = [...read(path.join(specs, f)).matchAll(/^#{2,4} +\W*((?:AC|EV)-\d+)\b[\s:.,—–-]*(.*)$/gm)].map(m => ({ id: m[1], title: plain(m[2]) })); // each criterion is one requirement
  if (fs.existsSync(folder)) for (const f of fs.readdirSync(folder)) {
    if (!/^[^_].*\.ya?ml$/.test(f)) continue;
    const y = read(path.join(folder, f)), id = top(y, 'id');
    if (id) cases[id] = { id, title: top(y, 'title'), statement: top(y, 'statement'), status: top(y, 'status'), notes: top(y, 'notes'), says: top(y, 'milestone').replace(/^(null|~)$/i, '') };
  }
  const front = text.startsWith('---') ? text.split(/^---\s*$/m)[1] : text;
  const milestones = front.split(/^(?:projects|backlog):/m)[0].split(/^\s*- id:\s*/m).slice(1).map(b => ({
    id: bare(b.split('\n')[0]),
    name: bare((b.match(/^\s*name:\s*(.*)$/m) || [])[1]),
    cases: ((b.match(/use_cases:([\s\S]*?)(?=\n\s*[a-z_]+:|$)/) || [])[1]?.replace(/(^|\s)#.*$/gm, '').match(/[A-Z]+-\d+/g) || []).map(id => cases[id] ||= { id, title: id, statement: '', status: '', notes: '', says: '' }),
  }));
  const name = id => { const m = milestones.find(x => x.id === id); return m ? `"${m.name}" (${id})` : id; };
  const useCases = Object.values(cases).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  for (const c of useCases) {
    const L = milestones.filter(m => m.cases.includes(c)).map(m => m.id), says = c.says === 'backlog' ? '' : c.says;
    c.clash = L.length > 1 || c.says && says !== (L[0] || '') ? `Its own file says ${says ? name(says) : c.says ? 'no milestone (backlog)' : 'nothing about a milestone'}. ${L.length ? `The milestones file lists it under ${L.map(name).join(' and ')}` : text ? 'The milestones file does not list it under any milestone' : 'There is no milestones file'}.` : '';
    c.milestone = c.clash ? '' : L[0] || '';
    delete c.says; c.needs = needs[c.id] || [];
  }
  return { milestones, useCases };
}

// ---------- what the repo says about itself: product/product.yaml, and the files it points at
const wrapped = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/([^\n|>])\n(?=[^\s|>#`~*+-]|\*\*|\*[^\s*])(?!\d+[.)] )/g, (all, c, at, t) => /^\s*(#|\||```|---)/.test(t.slice(t.lastIndexOf('\n', at) + 1)) ? all : c + ' '); // one paragraph is one line
export const MOST = 1000; // decisions read for one product
export function written(dir) {
  const y = read(path.join(dir, 'product/product.yaml')), missing = [];
  // Only Markdown inside the product's own folder is ever read
  const at = f => { try { const root = fs.realpathSync(dir), r = fs.realpathSync(path.join(dir, f)); return r.startsWith(root + path.sep) && (fs.statSync(r).isDirectory() || /\.md$/.test(r)) ? r : ''; } catch { return ''; } };
  const find = (key, usual) => { const said = top(y, key); if (said && !at(said)) missing.push(said); return said ? at(said) && said : usual.find(at) || ''; };
  const text = (f, most = Infinity) => wrapped(read(at(f)).slice(0, most)), title = t => plain((t.match(/^#+ +(.*)$/m) || [])[1] || '');
  const parts = t => t.split(/^(?=## )/m).map(s => ({ title: /^## /.test(s) ? title(s) : '', text: s.replace(/^\s*#{1,2} .*\n?/, '').trim() })).filter(s => s.text);
  const file = find('direction', ['product/direction.md', 'product/discovery/brief.md']), d = find('decisions', ['product/decisions', 'product/discovery/decisions.md']);
  const lost = d ? [] : [top(y, 'decisions')].filter(Boolean), open = f => { try { fs.accessSync(at(f), fs.constants.R_OK); return true; } catch { lost.push(f); return false; } }; // a file that is there but cannot be read is said to be so
  const urls = k => top(y, k).split(/[\s,]+/).map(publicUrl).filter(Boolean).slice(0, 5);
  const L = !d || !open(d) ? [] : fs.statSync(at(d)).isDirectory() ? fs.readdirSync(at(d)).filter(f => /^[^_].*\.md$/.test(f) && f !== 'README.md').sort().reverse().map(f => path.join(d, f)).filter(at).filter(open).map(f => { const t = text(f); return { file: f, title: title(t) || NAME(f), text: t.replace(/^\s*# .*\n?/, '').trim() }; })
    : parts(text(d)).filter(s => s.title).map(s => ({ file: path.normalize(d), ...s }));
  // A log grows at one end. Its dates, or else its numbers, say which. Past the limit, the newest are kept
  const E = L.map(entry), age = E.length > MOST && ['at', 'id'].map(k => [E[0], E.at(-1)].map(c => k === 'at' ? c.at : +/\d+/.exec(c.id)?.[0] || 0)).find(([a, b]) => a && b && a !== b), first = age ? age[0] > age[1] : !!d && fs.statSync(at(d)).isDirectory();
  return { about: top(y, 'about'), direction: file ? { file, parts: parts(text(file, 60_000)) } : null, choices: first ? E.slice(0, MOST) : E.slice(-MOST), ...(E.length > MOST && { unread: E.length - MOST }), ...(lost.length && { lost }), missing, live: { on: urls('live'), off: urls('stays_off'), builds: top(y, 'builds').slice(0, 100) } };
}

/** When each written decision first went in, and the commit that added it: the oldest one to hold its heading, or its file. */
async function firstIn(dir, choices) {
  const files = [...new Set(choices.map(c => c.file))], one = files.length === 1, at = {}; let k = null, f = '', fresh = false; if (!files.length) return choices;
  const key = t => entry({ file: '', title: plain(t), text: '' }).id || plain(t), put = x => { if (!at[x] || k.at <= at[x].at) at[x] = k; };
  for (const l of (await out('git', ['-C', dir, '-c', 'core.quotePath=false', 'log', '--all', '--no-merges', one ? '--follow' : '--no-renames', '--relative', '-U0', '-p', '--format=%x01%H%x09%at%x09%s', '--', one ? files[0] : path.dirname(files[0])])).split('\n')) {
    if (l[0] === '\x01') { const [h, t, ...s] = l.slice(1).split('\t'); k = { h, at: t * 1000, text: plain(s.join(' ')) }; }
    else if (l.startsWith('--- ')) fresh = l === '--- /dev/null'; else if (l.startsWith('+++ b/')) { f = l.slice(6).replace(/\t$/, ''); if (fresh) put('file:' + f); }
    else if (l.startsWith('+## ')) put(key(l.slice(4)));
  }
  return choices.map(c => { const added = (one && at[key(c.title)]) || at['file:' + c.file]; return { ...c, added, at: c.at || added?.at || fs.statSync(path.join(dir, c.file)).mtimeMs }; }); // not committed yet: when its file was last written
}

const HOSTS = [['Cloudflare Workers', /(^|\/)wrangler\.(jsonc?|toml)$/], ['Vercel', /(^|\/)vercel\.json$/], ['Fly.io', /(^|\/)fly\.toml$/],
  ['Railway', /(^|\/)railway\.(json|toml)$/], ['App stores', /(^|\/)eas\.json$/], ['Netlify', /(^|\/)netlify\.toml$/], ['Container', /(^|\/)Dockerfile$/]];
const NOTPROD = /(^|\/)(node_modules|tests?|e2e|evals?|templates?|fixtures?|examples?)\//;

const NAME = f => path.basename(f).replace(/\.\w+$/, '').replace(/^\d+[-_]/, '').replace(/[-_]+/g, ' ').replace(/^ade\b/, 'ADE');
const RECORD = /(^|\/)docs\/pr\//i, FIRST = /how[-_ ]it[-_ ]fits[-_ ]together/i; // RECORD: what one pull request looked like, never how the product works now
async function drawings(dir, files, id = '') { // id: the file named after the product comes before one about a part of it
  const own = d => d.name.toLowerCase().startsWith(id.toLowerCase() + ' '), L = files.filter(f => /\.excalidraw$/.test(f) && !NOTPROD.test(f) && !RECORD.test(f) && fs.existsSync(path.join(dir, f)));
  return (await Promise.all(L.map(async f => ({ file: f, name: NAME(f), of: ABOUT_PRODUCT.test(f) ? 'product' : 'system', at: +(await out('git', ['-C', dir, 'log', '-1', '--format=%ct', '--', f])) * 1000 })))).sort((a, b) => FIRST.test(b.file) - FIRST.test(a.file) || FIRST.test(a.file) && own(b) - own(a) || b.at - a.at || a.name.localeCompare(b.name));
}
const ABOUT_PRODUCT = /(product|story|opportunit|journey|persona|wardley|discovery)/i; // the rest is technical
const KEEP = ['id', 'type', 'x', 'y', 'width', 'height', 'angle', 'points', 'text', 'fontSize', 'lineHeight', 'textAlign', 'containerId', 'strokeColor', 'backgroundColor', 'strokeWidth', 'strokeStyle', 'opacity', 'roundness', 'startArrowhead', 'endArrowhead'];

async function pictures(p, files) {
  const pics = files.filter(f => /\.(png|jpe?g|webp)$/i.test(f) && !/(icon|logo|favicon|apple-touch|baseline|__snap)/i.test(f) && !NOTPROD.test(f));
  if (!pics.length) return [];
  const log = await out('git', ['-C', p.dir, 'log', '--format=@%ct', '--name-only', '--diff-filter=AM', '--relative', '--', '*.png', '*.jpg', '*.jpeg', '*.webp']);
  const when = {}; let t = 0;
  for (const l of log.split('\n')) if (l[0] === '@') t = +l.slice(1) * 1000; else if (l && !when[l]) when[l] = t;
  const score = f => (/(screen|mock|shot|page|home|desktop)/i.test(f) ? 2 : !RECORD.test(f) && /(diagram|architecture|map|how-)/i.test(f) ? 1 : 0); // 1 is shown as a diagram
  return pics.filter(f => fs.existsSync(path.join(p.dir, f)) && fs.statSync(path.join(p.dir, f)).size > 15_000)
    .map(f => ({ file: f, name: NAME(f), of: ABOUT_PRODUCT.test(f) ? 'product' : 'system', at: when[f] || 0, kind: score(f), size: fs.statSync(path.join(p.dir, f)).size }))
    .sort((a, b) => b.at - a.at).slice(0, 48);
}

async function pulls(repo) {
  const L = JSON.parse(await out('gh', ['pr', 'list', '-R', repo, '--state', 'all', '-L', '40', '--json', 'number,title,body,state,isDraft,createdAt,url,baseRefName,headRefName,headRefOid,isCrossRepository,files,statusCheckRollup'], { must: true }));
  return L.map(x => {
    const c = x.statusCheckRollup || [], bad = c.filter(k => ['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED'].includes(k.conclusion || k.state));
    const busy = c.some(k => k.status && k.status !== 'COMPLETED' || k.state === 'PENDING');
    return { n: x.number, title: x.title, body: (x.body || '').slice(0, 12_000), state: x.state, draft: x.isDraft, at: Date.parse(x.createdAt), url: x.url, base: x.baseRefName, branch: x.headRefName, head: x.headRefOid, fork: x.isCrossRepository, files: (x.files || []).map(f => f.path), run: (x.body?.match(/ADE-run:\s*([0-9a-f]{10})\b/) || [])[1] || '', built: c.filter(k => k.name && k.status).map(k => ({ name: k.name, state: resultOf(k), at: Date.parse(k.completedAt || k.startedAt) || 0 })), checks: !c.length ? 'No checks' : bad.length ? 'Checks failed' : busy ? 'Checks running' : 'Checks passed' };
  });
}
export async function readRepo(p, asked = {}) {
  const git = (...a) => out('git', ['-C', p.dir, ...a]), here = p.sub ? ['--', '.'] : [];
  const [ls, log, trees, remote] = await Promise.all([
    git('ls-files'), git('log', '--all', '--no-merges', '--since=30 days ago', '-n', '150', '--format=%h%x09%ct%x09%an%x09%s', ...here),
    git('worktree', 'list', '--porcelain'), git('remote', 'get-url', 'origin')]);
  const files = ls.split('\n').filter(Boolean);
  const repo = (remote.match(/github\.com[:/](.+?)(?:\.git)?\s*$/) || [])[1] || '';
  const asking = !repo ? [] : asked[repo] ||= attempt(`Pull requests for ${repo}`, () => pulls(repo), null), work = workHere(p, repo, !!remote.trim(), trees, asking), all = await asking || [], main = repo ? await (asked['main ' + repo] ||= out('gh', ['api', `repos/${repo}/commits/HEAD`, '--jq', '.sha'])) : '';
  const mine = p.sub ? all.filter(x => x.files.some(f => f.startsWith(p.sub + '/'))) : all;
  const own = written(p.dir), prs = mine.filter(x => x.state === 'OPEN').map(({ built, ...x }) => { const b = own.live.builds && built.find(k => k.name === own.live.builds); return b ? { ...x, build: { state: b.state, at: b.at } } : x; }), runPrs = Object.fromEntries(all.filter(x => x.run).map(x => [x.run, { n: x.n, state: x.state }]));
  const model = productModel(p.dir);
  return {
    ...p, repo, main: main.trim(), about: own.about || about(p.dir), direction: own.direction, choices: link(p.id, await firstIn(p.dir, own.choices), model.useCases), unread: own.unread || 0, lost: own.lost, missing: own.missing, live: own.live,
    commits: log.split('\n').filter(Boolean).map(l => { const [h, t, who, ...s] = l.split('\t'); return { h, at: t * 1000, who, text: s.join(' ') }; }),
    prs, runPrs, prStates: Object.fromEntries(all.map(x => [x.n, x.state])), ...model, pictures: await pictures(p, files), drawings: await drawings(p.dir, files, p.id), work: await work,
    hosts: HOSTS.flatMap(([name, re]) => files.filter(f => re.test(f) && !NOTPROD.test(f)).map(f => ({ name, file: f }))),
  };
}

// ---------- work on this computer: the main folder and every other copy, and whether anything in them could be lost
// What could not be read is null here, so it is never taken for clean, saved or merged.
// Ignored files that can be made again. Anything else git ignores, such as a database or .env, is in no commit, so losing the copy loses it
const REMADE = /^(?:.*\/)?(?:node_modules\/?|(?:dist|build|coverage|test-results|playwright-report|\.next|\.nuxt|\.svelte-kit|\.astro|\.turbo|\.vite|\.cache|\.parcel-cache|\.nyc_output|\.venv|venv|__pycache__|\.(?:pytest|mypy|ruff)_cache)\/|\.DS_Store|\.eslintcache|[^/]+\.(?:tsbuildinfo|pyc))$/;
const merged = new Set(); // commits GitHub said are in a pull request merged into the main branch. That never changes
/** The pull requests a commit is in, whatever their age. */
const pullsWith = (repo, sha) => out('gh', ['api', `repos/${repo}/commits/${sha}/pulls`], { must: true, timeout: 10_000 }).then(t => JSON.parse(t).map(x => ({ n: x.number, title: x.title, url: x.html_url, base: x.base?.ref, state: x.merged_at ? 'MERGED' : x.state.toUpperCase() }))).catch(e => /HTTP 422/.test(e.stderr) ? 'absent' : null); // 422: GitHub does not have it
/** What is in a copy and in no commit: files that changed or are new, and ignored ones that cannot be made again. Null when git cannot say. */
export const contents = (dir, main = false, here = []) => out('git', ['--no-optional-locks', '-C', dir, '-c', 'core.quotePath=false', 'status', '--porcelain', '-uall', '--ignore-submodules=none', ...(main ? [] : ['--ignored=matching']), ...here], { must: true, timeout: 10_000 }).then(t => { const L = t.split('\n').filter(Boolean).map(l => [l.startsWith('!!'), l.slice(3).replace(/^"|"$/g, '')]); return { changed: L.filter(([no]) => !no).map(([, f]) => f), holds: L.filter(([no, f]) => no && !REMADE.test(f)).map(([, f]) => f) }; }).catch(() => null);
async function readCopies(p, repo, online, trees, asking, ask = sha => pullsWith(repo, sha)) { // asking: the newest pull requests, still on their way while git is read
  const git = (dir, ...a) => out('git', ['--no-optional-locks', '-C', dir, ...a], { must: true, timeout: 10_000 }).catch(() => null), here = p.sub ? ['--', '.'] : [];
  const common = await git(p.dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'), own = common && path.join(common.trim(), 'worktrees'), kept = new Map((own && fs.existsSync(own) ? fs.readdirSync(own) : []).map(n => [path.dirname(path.resolve(own, n, read(path.join(own, n, 'gitdir')).trim())), path.join(own, n)])); // where git keeps what it knows about each copy
  const T = trees.split('\n\n').map((b, i) => { const at = k => (b.match(new RegExp(`^${k} (.*)$`, 'm')) || [])[1] || '', dir = at('worktree'), there = fs.existsSync(dir), cut = /^prunable/m.test(b); return { dir, locked: /^locked/m.test(b), git: kept.get(dir), main: !i, sha: at('HEAD'), branch: at('branch').replace('refs/heads/', ''), gone: !there && !/^locked/m.test(b), lost: cut && there }; }).filter(t => t.sha).slice(0, p.sub ? 1 : undefined);
  if (!T.length) return null;
  const shas = [...new Set(T.map(t => t.sha).filter(s => /[^0]/.test(s)))], names = online ? ['HEAD', 'main', 'master'].map(x => 'refs/remotes/origin/' + x) : ['refs/heads/main', 'refs/heads/master'];
  const [found] = (await git(p.dir, 'for-each-ref', '--format=%(refname) %(symref)', ...names) || '').split('\n').map(l => l.split(' ')).filter(([f]) => names.includes(f)), base = found ? [found[0]] : [], into = found && (found[1] || found[0]).replace('refs/remotes/origin/', ''); // git also lists what is under such a name, like main/old
  const inMain = x => x.state === 'MERGED' && !!into && x.base === into, headsOf = L => (L || []).filter(inMain).map(x => x.head); // merged into another branch, the work may never reach the main one
  const outside = (...known) => !shas.length ? new Set() : git(p.dir, 'rev-list', '--ignore-missing', ...shas, '--not', ...known).then(t => t === null ? null : new Set(t.split('\n'))); // the commits that are in none of these
  const [pulls, log, unpushed, unmerged, files] = await Promise.all([asking, shas.length ? git(p.dir, 'log', '--no-walk=unsorted', '--ignore-missing', '--format=%H%x09%ct%x09%s', ...shas) : '', outside('--remotes'), Promise.resolve(asking).then(L => outside(...base, ...headsOf(L))),
    Promise.all(T.map(t => t.gone || t.lost ? null : contents(p.sub ? p.dir : t.dir, t.main, here)))]);
  const info = new Map((log || '').split('\n').map(l => { const [h, at, ...s] = l.split('\t'); return [h, { at: at * 1000, text: s.join('\t') }]; }));
  const isMerged = async sha => { if (merged.has(repo + sha)) return true; const P = repo && await ask(sha); return Array.isArray(P) && P.some(inMain) && !!merged.add(repo + sha); };
  /** How many commits were made in a copy and then left, on a branch here or on none, and are not on GitHub. An amended commit was replaced, so it does not count. One dropped by a reset or rebase counts when no branch here remembers it, because then only the copy does. */
  const leftIn = async t => {
    const log = t.git && await git(p.dir, 'reflog', 'show', '--format=%H%x09%gs', `worktrees/${path.basename(t.git)}/HEAD`), past = log && await git(p.dir, 'log', '-g', '--branches', '--format=%H'); if (!log || past === null) return null;
    const known = new Set(past.split('\n')), R = log.trim().split('\n').map(l => l.split('\t')), safe = ['--not', t.sha, ...(online ? ['--remotes=origin'] : []), ...base, ...headsOf(pulls)], set = (...a) => git(p.dir, 'rev-list', '--ignore-missing', ...a, ...safe).then(x => x === null ? null : new Set(x.split('\n')));
    for (let n = 0; n < 5; n++) { // a branch whose pull request is too old to be listed is asked about, newest first
      const lost = await set(...new Set(R.map(r => r[0]))), branches = lost && await set('--branches'); if (!branches) return null;
      const L = R.filter(([h], i) => lost.has(h) && (branches.has(h) || /^checkout:/.test(R[i - 1]?.[1]) || !known.has(h) && /^reset:|\(start\):/.test(R[i - 1]?.[1]))).map(r => r[0]); if (!L.length) return 0;
      if (n === 4 || !await isMerged(L[0])) { const all = await set(...new Set(L)); return all && all.size - 1; } safe.push(L[0]);
    }
  };
  return Promise.all(T.map(async (t, i) => {
    const c = info.get(t.sha), known = c && unpushed && unmerged, n = files[i] && files[i].changed.filter(f => !T.some(x => f.startsWith(path.relative(t.dir, x.dir) + '/'))).length, holds = files[i]?.holds || []; // another copy inside this folder is not a file of it
    let pr = (pulls || []).find(x => x.state === 'OPEN' && (x.head === t.sha || t.branch && !x.fork && x.branch === t.branch)), safe = pr?.head === t.sha, done = known && (!unmerged.has(t.sha) && online || merged.has(repo + t.sha)), unsure = !pulls, absent = false; // with nothing online, being in the main branch here saves nothing
    if (known && repo && !done && !safe) { let P = await ask(t.sha); unsure = !P; if (P === 'absent') { absent = !unpushed.has(t.sha); P = []; } const open = P?.find(x => x.state === 'OPEN'); if (P?.some(inMain)) { done = true; merged.add(repo + t.sha); } else if (open) { pr ||= open; safe = true; } }
    // A branch deleted on GitHub can still be remembered here, so GitHub's own answer counts more
    const only = known && !done && !safe && (absent || unpushed.has(t.sha)) ? await git(p.dir, 'rev-list', '--count', '--ignore-missing', t.sha, '--not', ...(absent ? ['--exclude=origin/*'] : []), '--remotes', ...(online ? base : []), ...headsOf(pulls), ...here) : '0';
    const ok = known && (done || safe || only === '0'), left = !t.main && ok && (done || t.gone) ? await leftIn(t) : 0;
    const state = t.gone ? ok && left === 0 ? '' : 'gone' : n ? 'unsaved' : n === null || only === null || left === null || !known && shas.includes(t.sha) ? 'unread' : +only || left ? 'local' : !known ? '' : t.main ? absent || unsure ? 'saved' : '' : pr ? 'waiting' : done ? holds.length ? 'holds' : 'done' : 'saved';
    return { state, title: pr?.title || c?.text || '', dir: short(t.dir), main: t.main, at: c?.at || 0, files: n || 0, only: +only || left || 0, unsure, ...(left && { left: true }), ...(state === 'holds' && { holds: holds.slice(0, 5), more: Math.max(0, holds.length - 5) }), ...(absent && { absent }), ...(pr && { pr: pr.n, url: pr.url }), sha: t.sha, copy: { dir: t.dir, git: t.git, branch: t.branch, locked: t.locked, gone: t.gone } };
  }));
}
/** The same, read right now, for a removal. Anything that fails here stops it. `G` is what GitHub said earlier in the same look: with it only git is read, and what was not asked then is not known. */
export async function copiesIn(p, G) {
  const git = (...a) => out('git', ['-C', p.repoDir, ...a], { must: true }), [trees, remotes] = await Promise.all([git('worktree', 'list', '--porcelain'), git('remote')]), online = remotes.split('\n').includes('origin');
  const repo = online ? (await git('remote', 'get-url', 'origin')).match(/github\.com[:/](.+?)(?:\.git)?\s*$/)?.[1] || '' : '', now = G || { pulls: repo ? await pulls(repo).catch(() => null) : [], with: new Map() }, L = await readCopies(p, repo, online, trees, now.pulls, async sha => { if (!G && !now.with.has(sha)) now.with.set(sha, await pullsWith(repo, sha)); return now.with.get(sha) ?? null; });
  if (!L) throw new Error('Git could not say which copies there are.'); return { L, online, repo, G: now };
}
export async function workHere(...a) {
  const L = await readCopies(...a); if (!L) return null;
  const ORDER = ['unsaved', 'local', 'unread', 'holds', 'waiting', 'saved'], key = x => x.state === 'waiting' ? x.pr : x.state === 'saved' ? x.sha : x.dir, count = s => L.filter(x => x.state === s).length;
  return { done: count('done'), gone: count('gone'), lines: L.filter((x, i) => ORDER.includes(x.state) && L.findIndex(y => y.state === x.state && key(y) === key(x)) === i).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || b.at - a.at).map(({ sha, copy, ...x }) => x) };
}

// ---------- chats that are open right now
function tail(file, bytes = 600_000) {
  const fd = fs.openSync(file, 'r');
  try { const size = fs.fstatSync(fd).size, n = Math.min(size, bytes), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, size - n); return b.toString('utf8'); }
  finally { fs.closeSync(fd); }
}
/** Each thing the person said, with the last answer to it */
export function turnsIn(text) {
  const L = [{ asked: '', said: '', at: 0 }];
  for (const l of text.split('\n')) {
    let j; try { j = JSON.parse(l); } catch { continue; }
    if (j.isSidechain || j.isMeta || j.isCompactSummary) continue;
    const c = j.message?.content;
    if (j.type === 'assistant' && Array.isArray(c)) { const t = c.filter(x => x.type === 'text').map(x => x.text).join('\n').trim(); if (t) { const w = L.at(-1); (w.all ||= []).push(t); w.at = Date.parse(j.timestamp) || 0; w.times = [...(w.times || []), w.at]; } }
    else if (j.type === 'user') {
      const t = typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '';
      if (t.trim() && !/^\s*(<|This session is being continued|\[Request interrupted)/.test(t)) L.push({ asked: t.trim(), said: '', at: 0 });
    }
  }
  // A short "nothing new" after a full answer must not hide it, so the last full answer is kept with what came after
  return L.filter(t => t.asked || t.all).map(({ asked, at, all = [], times = [] }) => { const last = all.at(-1) || '', main = all.findLast(t => t.length > 400 || /^\s*(#|\d+\.|>|\|)/m.test(t)) || last; return { asked, at, all, times, said: main === last ? last : `${main}\n\n${last}` }; });
}
export function lastWords(text) {
  const L = turnsIn(text), { said = '', asked = '' } = L.at(-1) || {};
  // Things the person has to do stay found for a few turns, whatever is said after them
  let todo = null; for (const t of L.slice(-4)) t.all.forEach((x, n) => { if (looksLikeSteps(x)) todo = { text: x, at: t.times[n] }; });
  return { said, at: L.findLast(t => t.at)?.at || 0, asked, question: question(said), todo };
}
// The question an answer ends on: its last quote block, or a last line ending in "?"
export function question(said) {
  const blocks = said.split(/\n(?!>)/).join('\n\u0000').split('\u0000').join('').match(/(^>.*(\n|$))+/gm);
  const quote = blocks?.at(-1)?.replace(/^>\s?/gm, '').trim();
  if (quote && /\?|\[y\]/.test(quote) && said.lastIndexOf('\n>') > said.length * 0.4) return quote;
  const line = said.trim().split('\n').at(-1)?.trim() || '';
  return /\?["')*_]*$/.test(line) || /plan-for-review\.md|\b(?:reply|say|answer) ["“'`]?(?:y|yes)\b/i.test(line) ? line : '';
}
/** Plans and pictures an answer names by their full path, that are really there. Nothing else can be read this way. */
export function filesIn(said) {
  const L = [...new Set(said.match(/(?:~|\/(?:Users|home|private|tmp|var))\/[^\s`"'),;:\]|]*\.(?:md|png|jpe?g|webp)\b/gi) || [])];
  return L.filter(f => { try { const real = fs.realpathSync(f.replace(/^~/, HOME)), s = fs.statSync(real); return s.isFile() && s.size < 5e6 && path.extname(real).toLowerCase() === path.extname(f).toLowerCase(); } catch { return false; } }).slice(0, 4);
}
const chatsNow = async () => JSON.parse(await out('claude', ['agents', '--json'], { must: true }));
/** Every folder an open chat works in: where it runs, and where its record says it went. Fails when that cannot be read. */
async function chatFolders(cfg) {
  return (await chatsNow()).flatMap(s => {
    if (typeof s.cwd !== 'string') throw new Error('A chat does not say where it runs.');
    let t = ''; try { t = tail(path.join(cfg.chats, slugOf(s.cwd), s.sessionId + '.jsonl')); } catch (e) { if (e.code !== 'ENOENT') throw e; } // a new chat has no file yet
    const went = t.match(/"cwd":"(?:[^"\\]|\\.)*"/g)?.at(-1); return [s.cwd, ...(went ? [JSON.parse(`{${went}}`).cwd] : [])];
  });
}
export async function openChats(cfg) {
  const L = await attempt('Open chats', chatsNow, []);
  return L.filter(s => s.sessionId && !(cfg.data && s.cwd === cfg.data)).map(s => { // the app's own short calls to Claude are not chats
    let w = { said: '', at: 0, asked: '', question: '' };
    const f = path.join(cfg.chats, slugOf(s.cwd), s.sessionId + '.jsonl');
    try { w = lastWords(tail(f)); } catch { /* the chat has no file yet */ }
    const busy = s.status === 'busy';
    return { id: s.sessionId, pid: s.pid, name: s.name || 'Unnamed chat', dir: s.cwd, state: busy ? 'Working' : w.question ? 'Asks you' : 'Idle', at: w.at || s.startedAt, since: s.startedAt || 0, asked: w.asked.slice(0, 600), said: w.said.slice(0, 6000), files: filesIn(w.said), todo: w.todo || null, question: busy ? '' : w.question.slice(0, 1500) };
  });
}

// ---------- past chats, already split into topics with their outcomes and decisions
export async function pastChats(cfg) {
  const empty = { topics: [], decisions: [], outcomes: [] };
  if (!cfg.topicsDb) return empty;
  return attempt('Past chats', () => {
    const db = new DatabaseSync(cfg.topicsDb.replace(/^~/, HOME), { readOnly: true });
    try {
      const chat = Object.fromEntries(db.prepare('select id, project, coalesce(ai_title, title) name from sessions').all().map(s => [s.id, s]));
      const by = {};
      for (const t of db.prepare('select id, topic_id, title, summary, takeaways from threads order by id').all()) (by[t.topic_id] ||= []).push({ id: t.id, title: t.title, summary: t.summary, points: JSON.parse(t.takeaways || '[]') });
      const said = {};
      for (const r of db.prepare('select tt.thread_id, t.id, t.ts, coalesce(g.ask, substr(t.question, 1, 160)) ask, substr(t.question, 1, 400) q, g.gist from thread_turns tt join turns t on t.id = tt.turn_id left join turn_gists g on g.turn_id = t.id order by t.ts').all()) (said[r.thread_id] ||= []).push({ at: Date.parse(r.ts), ask: r.ask, gist: r.gist || '', q: r.q || '' }); // q finds the same words in the chat itself, and never leaves the server
      const topics = db.prepare("select id, session_id, name, summary from topics where name <> 'Unsorted'").all().map(t => {
        const threads = (by[t.id] || []).map(({ id, ...x }) => ({ ...x, turns: said[id] || [] }));
        return { id: String(t.id), chat: t.session_id, chatName: chat[t.session_id]?.name || '', slug: chat[t.session_id]?.project || '', name: t.name, outcome: t.summary || '', threads, at: Math.max(0, ...threads.flatMap(x => x.turns.map(q => q.at))) };
      }).filter(t => t.at);
      const decisions = [], outcomes = [];
      for (const b of db.prepare('select b.turn_id, b.data, t.ts, t.session_id, substr(t.question, 1, 400) q from breakdowns b join turns t on t.id = b.turn_id').all()) {
        const d = JSON.parse(b.data), base = { at: Date.parse(b.ts), chat: b.session_id, chatName: chat[b.session_id]?.name || '', slug: chat[b.session_id]?.project || '' };
        const why = { wanted: d.intent || [], result: d.outcome || [], open: d.talking_points || [], q: b.q || '' };
        (d.decisions || []).forEach((x, n) => decisions.push({ ...base, ...why, id: `${b.turn_id}-${n}`, text: x.text, by: x.by === 'user' ? 'You' : 'An agent' }));
        outcomes.push({ ...base, text: (d.outcome || [])[0] || '' });
      }
      const newest = (a, b) => b.at - a.at;
      return { topics: topics.sort(newest), decisions: decisions.sort(newest), outcomes: outcomes.sort(newest) };
    } finally { db.close(); }
  }, empty);
}

// ---------- everything together. A chat belongs to the product whose folder it ran in.
// A chat about a whole company belongs to the company.
export function owner(products, where, folders = {}) {
  const s = slugOf(where), P = [...products.map(p => [p.dir, p.id]), ...products.filter(p => p.company).map(p => [p.repoDir, p.company]), ...Object.entries(folders).map(([d, id]) => [d.replace(/^~/, HOME), id])];
  return P.filter(([d]) => s === slugOf(d) || s.startsWith(slugOf(d) + '-')).sort((a, b) => b[0].length - a[0].length)[0]?.[1] || '';
}
export function makeSources(cfg, edits = null, ties = () => new Map()) { // ties: the commits each past exchange made
  // Start from what was read last time, so the first page is quick, and read again behind it. Repos an older version saved, without use cases or what decisions link to, are read first
  const file = path.join(cfg.data, 'read.json'), kept = {};
  try { for (const [k, value] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) if (k !== 'repos' || value.every(p => p.useCases?.every(c => c.needs) && (p.choices || []).every(c => c.uses))) kept[k] = { at: 0, value, job: null }; } catch { /* first run */ }
  const keep = () => { try { fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 }); fs.writeFileSync(file + '.new', JSON.stringify(Object.fromEntries(Object.entries(kept).filter(([, k]) => k.value).map(([n, k]) => [n, k.value]))), { mode: 0o600 }); fs.renameSync(file + '.new', file); } catch (e) { console.error(e.message); } };
  const every = (key, ms, fn) => {
    const k = kept[key] ||= { at: 0, value: null, job: null };
    if (!k.job && Date.now() - k.at > ms) k.job = fn().then(v => { k.value = v; k.at = Date.now(); if (ms > 30_000) keep(); }).finally(() => { k.job = null; });
    return k.value ? Promise.resolve(k.value) : k.job.then(() => k.value);
  };
  return {
    async state() {
      const [products, chats, past, companyDrawings] = await Promise.all([
        every('repos', 120_000, async () => (asked => findRepos(cfg).then(L => Promise.all(L.map(p => readRepo(p, asked)))))({})),
        every('chats', 8_000, () => openChats(cfg)), every('past', 60_000, () => pastChats(cfg)), every('companies', 120_000, async () => Object.fromEntries(await Promise.all(Object.keys(cfg.companies).map(async id => { const dir = path.join(cfg.root, id); return [id, await drawings(dir, (await out('git', ['-C', dir, 'ls-files'])).split('\n').filter(f => f && !f.startsWith('products/')))]; }))))]);
      const own = (L, at) => L.map(({ slug, ...x }) => ({ ...x, p: owner(products, at === 'slug' ? slug : x.dir, cfg.chatFolders) }));
      const linked = join(products, (edits ? edits.decisions : L => L)(own(past.decisions, 'slug')), ties());
      return { now: Date.now(), products: linked.products, companies: cfg.companies, companyDrawings, chats: own(chats, 'dir'), topics: own(past.topics, 'slug'), decisions: linked.decisions, outcomes: own(past.outcomes, 'slug'), hasPast: !!cfg.topicsDb, problems: [...problems].map(([source, text]) => ({ source, text })) };
    },
    forget() { if (kept.repos) kept.repos.at = 0; }, // look at the repos again on the next read
    freshChats: () => openChats(cfg), // read right now, for checks before sending
    chatFolders: () => chatFolders(cfg),
    // Only diagrams already listed can be read, and only what drawing them needs
    async drawing(id, file) {
      const s = await this.state(), p = s.products.find(x => x.id === id), dir = p?.dir || (Object.hasOwn(cfg.companies, id) && path.join(cfg.root, id));
      if (!dir || !(p?.drawings || s.companyDrawings[id]).some(x => x.file === file)) return null;
      return JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).elements.filter(e => !e.isDeleted).map(e => Object.fromEntries(KEEP.filter(k => e[k] !== undefined && e[k] !== null).map(k => [k, e[k]])));
    },
    // The recent back and forth of an open chat
    async talk(chat) {
      const c = (await this.state()).chats.find(x => x.id === chat); if (!c) return null;
      try { return turnsIn(tail(path.join(cfg.chats, slugOf(c.dir), c.id + '.jsonl'), 6_000_000)).slice(-40).map(t => ({ asked: t.asked.slice(0, 4000), said: t.said.slice(0, 20_000), at: t.at })); } catch { return []; }
    },
    // Only a file an open chat's last answer points to can be read
    /** Pictures and files an agent named lately, newest first, with what it said about each. */
    async named(chat) {
      const c = (await this.state()).chats.find(x => x.id === chat); if (!c) return [];
      let L = []; try { L = turnsIn(tail(path.join(cfg.chats, slugOf(c.dir), c.id + '.jsonl'), 6_000_000)); } catch { return []; }
      const all = L.flatMap(t => (t.all || []).map((text, i) => ({ text, at: t.times[i] }))).filter(m => Date.now() - m.at < 3 * 864e5).reverse(), seen = new Set();
      return all.flatMap(m => filesIn(m.text).map(file => ({ file, at: m.at, text: m.text.slice(0, 1200) }))).filter(x => !seen.has(x.file) && seen.add(x.file)).slice(0, 10);
    },
    async file(chat, file) {
      const c = (await this.state()).chats.find(x => x.id === chat);
      return c?.files.includes(file) && filesIn(file).length ? file.replace(/^~/, HOME) : null;
    },
    /** The editable file a listed picture or diagram was made from, or the picture itself. */
    async source(id, file) {
      const s = await this.state(), p = s.products.find(x => x.id === id), dir = p?.dir || (Object.hasOwn(cfg.companies, id) && path.join(cfg.root, id));
      if (!dir || ![...(p?.pictures || []), ...(p?.drawings || s.companyDrawings[id] || [])].some(x => x.file === file)) return null;
      const f = path.join(dir, file), bare = f.replace(/(\.excalidraw)?\.\w+$/, '');
      return ['.excalidraw', '.html', '.d2', '.mmd', '.svg'].map(x => bare + x).find(x => fs.existsSync(x)) || (fs.existsSync(f) ? f : null);
    },
    // Only pictures already listed on a product can be read
    async picture(id, file) {
      const p = (await this.state()).products.find(x => x.id === id);
      return p?.pictures.some(x => x.file === file) ? path.join(p.dir, file) : null;
    },
  };
}
