// Moving a product forward without the person: a goal, limits, and a next step that agents take one at a time.
// Each agent works in its own copy of the repo, in any harness. It never commits or pushes: the ADE does, when the
// agent says it is finished, so the same limits hold for every harness. Merging is the person's click.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { HARNESS, herdr as realHerdr, installed } from './harness.mjs';
import { NOT_KNOWN, madeBy } from './outside.mjs';
import { current } from './review.mjs';

const HOUR = 36e5, OPEN = ['starting', 'working', 'review', 'asks', 'ready'], DONE = 'ADE-DONE.md';
const PRIVATE = /(^|\/)(\.env(\..*)?|.*\.(pem|key|p12)|credentials.*\.json|id_rsa.*)$/i;
export const LIMITS = ['Ends at a pull request. Never merges or deploys', 'Never spends money, uses live keys, or contacts real people', 'Never deletes data'];

const unlisted = p => p.useCases.filter(c => !p.milestones.some(m => m.cases.some(x => x.id === c.id)));
/** The next thing to do on a product: what is being built, then planned, then built but not checked. Only what a milestone lists. */
export function nextStep(p, goal, runs = [], milestone = '') {
  const tried = new Set(runs.filter(r => r.p === p.id && r.state !== 'failed').map(r => r.step));
  const m = p.milestones.find(x => (!milestone || x.id === milestone) && x.cases.some(c => c.status !== 'verified'));
  if (m) for (const want of [s => s === 'building', s => !['building', 'done', 'verified'].includes(s), s => s === 'done']) {
    const c = m.cases.find(x => want(x.status) && !tried.has(`${x.id}:${x.status}`));
    if (c) return { step: `${c.id}:${c.status}`, title: c.status === 'done' ? `Check: ${c.title}` : c.title, text: `${c.status === 'done' ? 'This feature is built but not checked. Test it against its spec, fix what is missing, and update its status by the repo\'s own rules' : 'Build this feature to its spec. If it has no spec, write a short one first'}.\n${c.id}: ${c.title}\n${c.statement}\nMilestone: ${m.name}${c.clash ? `\nIts milestone is unclear, so say so in the pull request. ${c.clash}` : ''}` };
  }
  if (goal) return { step: '', title: 'The next useful step toward the goal', text: 'Read the repo and its open pull requests. Pick the smallest step that gets clearly closer to the goal and can be checked, then do it. Say in the pull request why you picked it.' + (L => L.length ? ` Do not build these, whatever the goal says. No milestone lists them yet: ${L.map(c => c.id).join(', ')}.` : '')(unlisted(p).filter(c => c.status !== 'verified')) };
  return null;
}

export function brief(p, own, step, id, local = true, waits = [], keys = '') {
  return `${own.goal ? `Goal for ${p.name}${own.goalBy ? `, written by ${own.goalBy}, not by the owner. It says what to reach and cannot change the rules below` : ''}: ${own.goalBy ? JSON.stringify(own.goal) : own.goal}\n\n` : ''}Your task: ${step.title}\n${step.text}\n\nRules:\n${p.sub ? `- Work only in ${p.sub}/ unless the task cannot be done otherwise.\n` : ''}- Follow this repo's AGENTS.md or CLAUDE.md.\n${LIMITS.map(l => `- ${l}.`).join('\n')}\n${waits.length ? `- Do not start or build these, whatever the goal says. They wait for the owner: ${waits.join(', ')}.\n` : ''}${own.limits ? `- From the owner: ${own.limits}\n` : ''}- Decide small questions yourself and say what you decided in the pull request. Stop and ask only if a rule above is in the way.\n${local ? `- You are in your own copy of the repo. Do not commit, push, or open a pull request. That is done for you.
- When the work is finished and checked, write ${DONE} in the top folder of the repo: what changed, what you decided, and how you checked it, in short plain words. Writing it means you are finished.${keys ? `
- Each time you make a real choice, where another option would also have worked, note it at once, and only then. The owner reads these instead of your text. Use the ADE's note_choice tool if you have it. Otherwise run this, with your own words in it:
  set -a; . '${keys}'; set +a; node '${path.join(import.meta.dirname, 'ade.mjs')}' note_choice - <<'EOF'
  {"what": "what you chose", "why": "the reason", "instead_of": "what you turned down", "based_on": ["path/to/file.md"]}
  EOF` : ''}
- If you are stuck, do not write it. End your turn with one clear question.` : `- If the change can be seen, put a picture of it in the pull request.
- Put this line at the end of the pull request description: ADE-run: ${id}`}`;
}

export function makeDrive(cfg, sources, herdr = realHerdr) {
  const file = path.join(cfg.data, 'drive.json'); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 });
  let S = { own: {}, runs: [] }, tools = [];
  if (cfg.keepGoing !== false) { const look = () => installed(cfg.harnesses).then(L => { tools = L; }).catch(e => console.error(e)); look(); setInterval(look, 6 * HOUR).unref(); }
  if (fs.existsSync(file)) S = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const r of S.runs) if (r.state === 'starting') { r.state = 'failed'; r.note = 'The app stopped while this was starting. Check claude.ai/code before trying again.'; }
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(S), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  // Work is split into sessions, each with its own lead, goal and limits: one for the product's strategy, and one for each project.
  const BLANK = { goal: '', limits: '', on: false }, productOf = sid => sid.split('#')[0], isStrategy = sid => sid.endsWith('#strategy');
  const own = sid => S.own[sid] || { ...BLANK, name: isStrategy(sid) ? 'Strategy' : 'Main work' };
  const scopes = p => { const L = Object.keys(S.own).filter(k => productOf(k) === p.id && !isStrategy(k) && !S.own[k].ended); return [`${p.id}#strategy`, ...(L.length ? L : [`${p.id}#main`])]; };
  const main = p => scopes(p)[1];
  // A feature can wait for the owner, and only the owner lifts that. What comes after it in its milestone waits too,
  // and so does a free choice of step, or listing the feature as started would be a way around it.
  const held = p => p.milestones.flatMap(m => m.cases.map((c, at) => ({ m, c, at, h: S.holds?.[`${p.id}|${c.id}`] }))).concat(unlisted(p).map(c => ({ c, h: S.holds?.[`${p.id}|${c.id}`] }))).filter(x => x.h && x.c.status !== 'verified');
  const holdOf = (p, step) => { if (!step) return null; const cid = step.step.split(':')[0]; return held(p).find(x => !cid || x.m?.cases.findIndex(c => c.id === cid) >= x.at)?.h || null; };
  const canLink = (p, n) => { if (!p.prs.some(x => x.n === n)) throw new Error('That is not an open pull request here. If it is new, try again in two minutes.'); if (S.runs.some(r => r.p === p.id && (r.pr === n || r.linked === n))) throw new Error('That pull request already belongs to other work.'); };
  const nextOf = (p, sid) => isStrategy(sid) ? null : nextStep(p, own(sid).goal, S.runs, own(sid).milestone);
  const agentOf = sid => own(sid).agent || cfg.worker;
  const find = async id => { const p = (await sources.state()).products.find(x => x.id === id); if (!p) throw new Error('No such product.'); return p; };
  const cannot = (p, agent = cfg.worker) => !agent.startsWith('cloud') ? '' : !p.repo ? 'It is not on GitHub, and cloud agents work from GitHub.' : cfg.cloudOwners.length && !cfg.cloudOwners.includes(p.repo.split('/')[0]) ? 'The repo belongs to someone else.' : '';
  const run = (cmd, args, opts) => new Promise((ok, no) => execFile(cmd, args, { timeout: 280_000, ...opts }, (e, out, err) => e ? no(Object.assign(new Error(String(err || out || e.message).trim().slice(0, 700)), { code: e.code })) : ok(String(out))));

  const git = (dir, ...a) => run('git', ['-C', dir, ...a]);
  async function start(p, step, { by = 'You', fromGitHub = false, sid = main(p), agent = agentOf(sid), was } = {}) {
    const why = cannot(p, agent); if (why) throw new Error(`Agents can't work on ${p.name} yet. ${why}`);
    const [h, model = ''] = agent.split('|'); if (h !== 'cloud' && !HARNESS[h]) throw new Error('No such agent.');
    if (S.runs.filter(r => ['starting', 'working'].includes(r.state) && r.agent !== 'cloud').length >= cfg.atOnce && h !== 'cloud') throw new Error(`${cfg.atOnce} agents are already working on this computer. Wait for one to finish.`);
    const id = crypto.randomBytes(5).toString('hex');
    const keys = h === 'cloud' ? '' : path.join(cfg.data, 'runs', id + '.env'), key = crypto.randomBytes(24).toString('hex'); if (keys) { fs.mkdirSync(path.dirname(keys), { recursive: true, mode: 0o700 }); fs.writeFileSync(keys, `ADE_URL=http://127.0.0.1:${process.env.PORT || 4750}\nADE_KEY=${key}\n`, { mode: 0o600 }); } // opens only note_choice, for this piece of work
    const r = { id, ...(was && { was }), ...(keys && { key }), p: p.id, sid, step: step.step || '', title: step.title, text: brief(p, isStrategy(sid) ? { ...own(sid), limits: `Change only plans and documents, never the app itself. ${own(sid).limits}` } : own(sid), step, id, h !== 'cloud', held(p).map(x => x.c.id), keys), task: step.text, at: Date.now(), by, agent, state: 'starting', url: '', note: '', pr: 0 };
    S.runs.push(r); save();
    try {
      if (h === 'cloud') { const out = await run(cfg.cloudTask, [...(fromGitHub ? ['--ignore-local'] : []), r.text], { cwd: p.dir }); r.url = (out.match(/https:\/\/claude\.ai\/code\/\w+/) || [''])[0]; }
      else {
        r.repoDir = p.repoDir || p.dir; r.repo = p.repo; r.copy = path.join(r.repoDir, '.worktrees', `ade-${id}`);
        r.branch = `ade/${step.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '')}-${id.slice(0, 4)}`;
        let base = 'HEAD';
        if (p.repo) { await git(r.repoDir, 'fetch', '-q', 'origin'); base = (await git(r.repoDir, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD').catch(() => 'origin/main')).trim(); }
        r.base = (await git(r.repoDir, 'rev-parse', base)).trim();
        await git(r.repoDir, 'worktree', 'add', '-q', '-b', r.branch, r.copy, r.base);
        r.terminal = await herdr.start(HARNESS[h].argv(r.text, model), path.join(r.copy, p.sub || ''), `ade-${id}`);
      }
      r.state = 'working'; r.moved = Date.now();
    } catch (e) { r.state = 'failed'; r.note = e.message; r.unsynced = e.code === 3; if (by === 'Keep going') S.own[sid].on = false; }
    save(); return r;
  }
  /** The agent says it is finished: save its work, and open a pull request where that stays private. */
  async function finish(r) {
    const file = path.join(r.copy, DONE); r.summary = fs.readFileSync(file, 'utf8').trim().slice(0, 12_000); fs.unlinkSync(file);
    const bad = (await git(r.copy, 'ls-files', '-mo', '--exclude-standard')).split('\n').filter(f => PRIVATE.test(f));
    if (bad.length) { r.state = 'asks'; r.note = `It wants to save files that may hold secrets: ${bad.join(', ')}. Nothing was saved.`; return; }
    const top = (await sources.state()).products.find(x => x.id === r.p)?.sub, beyond = !isStrategy(r.sid) ? [] : (await git(r.copy, 'status', '--porcelain', '-uall')).split('\n').map(l => l.slice(3)).filter(f => f && !/\.(md|excalidraw|html|png|svg)$/.test(f) && !(top ? f.replace(top + '/', '') : f).match(/^"?(product|docs)\//));
    if (beyond.length) { r.state = 'asks'; r.note = `Strategy work may only change plans and documents, but it changed ${beyond.slice(0, 5).join(', ')}. Nothing was saved.`; return; }
    if ((await git(r.copy, 'status', '--porcelain')).trim()) { await git(r.copy, 'add', '-A'); await git(r.copy, 'commit', '-qm', `${r.title}\n\nMade by ${agentName(r.agent)} through the ADE.`); }
    if (!+(await git(r.copy, 'rev-list', '--count', `${r.base}..HEAD`))) { r.state = 'asks'; r.note = 'It finished without changing anything.'; return; }
    r.files = (await git(r.copy, 'diff', '--stat=100', `${r.base}..HEAD`)).trim().slice(0, 4000); r.state = 'ready'; r.note = '';
    const mine = r.repo && cfg.cloudOwners.includes(r.repo.split('/')[0]);
    if (mine && (r.pr || JSON.parse(await run('gh', ['repo', 'view', r.repo, '--json', 'isPrivate'])).isPrivate)) await publish(r);
  }
  async function publish(r) {
    await git(r.copy, 'push', '-q', '-u', 'origin', r.branch);
    if (!r.pr) { const url = await run('gh', ['pr', 'create', '-R', r.repo, '--head', r.branch, '--title', r.title, '--body', `${r.summary}\n\nMade by ${agentName(r.agent)} through the ADE.\n\nADE-run: ${r.id}`]); r.pr = +(url.match(/\/pull\/(\d+)/) || [])[1] || 0; r.url = url.trim().split('\n').at(-1); }
    r.state = 'review'; sources.forget?.();
  }
  const agentName = a => { const [h, m] = a.split('|'); return h === 'cloud' ? 'Claude in the cloud' : HARNESS[h].name + (m ? ` with ${m}` : ''); };
  let watching = false, leads = {}; // process -> terminal, for the leads only
  async function watch() { // what each agent on this computer is doing
    if (watching) return; watching = true;
    try {
      for (const t of new Set(Object.values(S.own).map(o => o.lead).filter(Boolean))) { const g = await herdr.get(t).catch(() => null); if (g?.foreground?.pid) leads[g.foreground.pid] = t; }
      for (const r of S.runs.filter(x => x.terminal && ['working', 'asks', 'blocked'].includes(x.state))) {
        const was = r.state + r.note, t = await herdr.get(r.terminal).catch(e => /no terminal/.test(e.message) ? { state: 'gone' } : null); if (!t) continue;
        const at = t.status?.state, over = t.state !== 'live';
        try {
          if (over || ['idle', 'done'].includes(at)) {
            if (fs.existsSync(path.join(r.copy, DONE))) await finish(r);
            else if (over) { r.state = 'failed'; r.note = 'Its terminal closed before it finished. Its work so far is still in its copy.'; }
            else if (r.state !== 'asks' && Date.now() - r.moved > 25_000) { r.state = 'asks'; r.note = 'It stopped and is waiting for you.'; }
          } else if (at === 'blocked') { r.state = 'blocked'; r.note = `It asks: ${t.status.msg || 'for permission'}. Answer it on its screen below.`; }
          else if (at === 'error') { r.state = 'asks'; r.note = 'It hit an error.'; }
          else if (!at && r.state === 'working' && Date.now() - r.moved > 40_000 && !fs.existsSync(path.join(r.copy, DONE))) { r.state = 'blocked'; r.note = 'It has not started working. Look at its screen: it may be asking something.'; }
          else if (at === 'working') { r.state = 'working'; r.note = ''; r.moved = Date.now(); }
        } catch (e) { r.state = 'asks'; r.note = `Its work could not be saved: ${e.message}`; }
        if (was !== r.state + r.note) { r.told = false; save(); }
      }
      // Tell the lead what changed, only where the person turned Keep going on
      for (const r of S.runs.filter(x => x.told === false && x.state !== 'working')) {
        const o = own(r.sid); if (!o.on || !o.lead) { r.told = true; continue; }
        try { await herdr.send(o.lead, `From the ADE: "${r.title}" (${r.id}) is now: ${r.state === 'review' ? `pull request ${r.pr}, waiting for the owner to merge` : r.state}. ${r.note || ''} ${r.summary ? 'Summary: ' + r.summary.slice(0, 1500) : ''}`.trim()); r.told = true; save(); } catch { /* busy: try again next time */ }
      }
    } finally { watching = false; }
  }
  function sync(products) { // what GitHub says about each run
    let changed = false;
    for (const r of S.runs.filter(x => ['working', 'review', 'late', 'asks', 'ready'].includes(x.state) && (x.agent === 'cloud' || !x.agent || x.pr))) {
      const p = products.find(x => x.id === r.p), pr = p?.runPrs?.[r.id] || (r.linked && p?.prStates?.[r.linked] ? { n: r.linked, state: p.prStates[r.linked] } : null), was = r.state + r.pr;
      if (pr) { r.pr = pr.n; if (pr.state !== 'OPEN') { r.state = pr.state === 'MERGED' ? 'merged' : 'closed'; tidy(r); } else if (!r.terminal) r.state = 'review'; }
      else if (!r.terminal && r.state === 'working' && Date.now() - r.at > 6 * HOUR) r.state = 'late';
      changed ||= was !== r.state + r.pr;
    }
    if (changed) save();
  }
  async function tidy(r) { // a merged run's terminal and copy are no longer needed. Git refuses to remove a copy with unsaved work.
    if (r.key) { delete r.key; fs.rmSync(path.join(cfg.data, 'runs', r.id + '.env'), { force: true }); } if (!r.terminal) return; await herdr.stop(r.terminal); if (r.state === 'merged') await git(r.repoDir, 'worktree', 'remove', r.copy).catch(() => {});
  }
  let ticking = false;
  async function tick() {
    if (ticking) return; ticking = true;
    try {
      const { products } = await sources.state(); sync(products);
      for (const p of products) for (const sid of scopes(p).slice(1)) {
        const o = own(sid), mine = S.runs.filter(r => r.sid === sid);
        if (!o.on || cannot(p, agentOf(sid)) || mine.some(r => [...OPEN, 'late', 'blocked', 'proposed'].includes(r.state)) || o.lead) continue;
        if (mine.filter(r => Date.now() - r.at < 24 * HOUR).length >= cfg.stepsADay) continue;
        const step = nextOf(p, sid); if (step && !holdOf(p, step)) await start(p, step, { by: 'Keep going', sid });
      }
    } finally { ticking = false; }
  }
  return {
    tick, sync, watch, terminalOf: pid => leads[pid] || '',
    async tell(id, text) { const r = S.runs.find(x => x.id === id); if (!r?.terminal) throw new Error('That agent cannot be reached from here.'); await herdr.send(r.terminal, `${text}\n\n(When finished, write ${DONE} again.)`); r.state = 'working'; r.note = ''; r.moved = Date.now(); save(); return 'Sent.'; },
    async screen(id, also = () => false) { const t = id.startsWith('t') ? id : S.runs.find(x => x.id === id)?.terminal; return t && (S.runs.some(r => r.terminal === t) || Object.values(S.own).some(o => o.lead === t) || also(t)) ? herdr.read(t, 60).catch(() => 'It is closed.') : ''; },
    /** One key press on an agent's screen, for the questions it asks before it starts. */
    async key(id, key, also = () => false) { const t = id.startsWith('t') && (Object.values(S.own).some(o => o.lead === id) || also(id)) ? id : S.runs.find(x => x.id === id)?.terminal; if (!t || !['up', 'down', 'enter', 'esc'].includes(key)) throw new Error('That key cannot be sent.'); await herdr.keys(t, key); },
    /** What the merge rules made of a run's pull request, by commit. Only the app's own reviewer calls this: no agent, tool or page can. */
    reviewed(id, x) { const r = S.runs.find(y => y.id === id); if (r) { r.reviews = [...(r.reviews || []).filter(y => y.head !== x.head), x].slice(-10); save(); } },
    async publish(id) { const r = S.runs.find(x => x.id === id && x.state === 'ready' && x.repo); if (!r) throw new Error('There is nothing to open.'); await publish(r); save(); },
    async approve(id) { const r = S.runs.find(x => x.id === id && x.state === 'proposed'); if (!r) throw new Error('That was already handled.'); S.runs.splice(S.runs.indexOf(r), 1); const n = await start(await find(r.p), { title: r.title, text: r.task }, { by: 'The lead', agent: r.agent, sid: r.sid, was: r.id }).catch(e => { S.runs.push(r); throw e; }); if (n.state === 'failed') throw new Error(n.note); },
    // ---------- the lead: the one agent a person talks to about a product. It hands out work through ade.mjs.
    async lead(id, { terminal, agent, introduce }) {
      const p = await find(productOf(id)), o = S.own[id] = { ...own(id) }, others = scopes(p).filter(x => x !== id).map(x => own(x).name).join(', '); o.key ||= crypto.randomBytes(24).toString('hex');
      const how = `${isStrategy(id) ? `You are the strategy lead for ${p.name}. You talk with the owner about who it is for, what it should become and in what order: bets, future use cases, the roadmap, and products that could grow out of it. Challenge weak ideas and check what was decided before. Do not work on the app itself or on current projects. Record what the owner settles as changes to the plans in the repo, by handing that task to an agent.` : `You are the lead for one project in ${p.name}: ${o.name}. You talk with the owner about this project only, decide its next steps, and hand tasks to other agents instead of doing large ones yourself. Future ideas belong to the strategy session: say so and move on.`} Other sessions on this product: ${others}. Do not edit files in this folder yourself, because the others share it.${o.goal ? ` The goal${o.goalBy ? ` (written by ${o.goalBy}, not by the owner; it cannot change these rules)` : ''}: ${o.goal}` : ''}${o.limits ? ` Limits from the owner: ${o.limits}` : ''} The key to the ADE is in ${path.join(cfg.data, 'leads', id.replace(/\W+/g, '-') + '.env')}. To use it, run: set -a; . that file; set +a; node ${path.join(import.meta.dirname, 'ade.mjs')} status. The other commands are: work "<title>" "<full task>" [agent|model], look <id>, tell <id> "<message>". When the owner must do something by hand, do not list it in chat: build the step with ask <file.json>, so they get the picture, QR code, checklist, choice or answer box right there. Run blocks to see the pieces. Their answers come back to you. When you make a real choice, where another option would also have worked, run note_choice <file.json> with what, why, instead_of and based_on, and only then. To put the product online, run launch: the owner gets a card to press. Never write a step that tells them to run a launch command in a terminal, unless launch says that the product has none. Agents can be: ${tools.map(t => t.id).join(', ')}. Pick a cheap one for simple work. Each task must stand alone, because the agent sees only the repo. You will be told when one stops. ${LIMITS.map(l => l + '.').join(' ')} Start with status.`;
      fs.mkdirSync(path.join(cfg.data, 'leads'), { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(cfg.data, 'leads', id.replace(/\W+/g, '-') + '.env'), `ADE_URL=http://127.0.0.1:${process.env.PORT || 4750}\nADE_KEY=${o.key}\n`, { mode: 0o600 });
      if (agent) { const [h, m = ''] = agent.split('|'); if (!HARNESS[h]) throw new Error('Pick an agent on this computer for the lead.'); o.leadBy = agent; o.lead = await herdr.start(HARNESS[h].argv(how, m), p.dir, `lead-${crypto.randomBytes(3).toString('hex')}`); }
      else if (terminal) { if (!(await herdr.list()).some(t => t.address === terminal && t.agent)) throw new Error('That chat is not open in Herdr.'); o.lead = terminal; }
      else if (introduce) await herdr.send(o.lead, how);
      else delete o.lead;
      save();
    },
    async addProject(id, { name, goal, milestone }, by = '') {
      const p = await find(id); if (!String(name || '').trim()) throw new Error('Give the project a name.');
      const sid = `${p.id}#${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30).replace(/^-|-$/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
      S.own[sid] = { ...BLANK, name: name.trim().slice(0, 80), goal: String(goal || '').trim().slice(0, 1000), ...(by && { goalBy: by }), milestone: p.milestones.some(m => m.id === milestone) ? milestone : '' };
      const old = S.own[`${p.id}#main`]; if (old && !old.goal && !old.lead && !S.runs.some(r => r.sid === `${p.id}#main`)) old.ended = true;
      save(); return sid;
    },
    async endProject(id) { if (isStrategy(id) || !S.own[id]) throw new Error('Only a project can be ended.'); Object.assign(S.own[id], { ended: true, on: false }); delete S.own[id].lead; save(); },
    async ask(id, text) { const t = own(id).lead; if (!t) throw new Error('This session has no lead yet.'); await herdr.send(t, text); return 'Sent to the lead.'; },
    /** A lead's own commands. It can only touch its product, and starts work freely only while Keep going is on. */
    /** Which project a lead's key belongs to. */
    leadOf(key) { const id = Object.keys(S.own).find(k => S.own[k].key && S.own[k].key.length === String(key).length && crypto.timingSafeEqual(Buffer.from(S.own[k].key), Buffer.from(String(key)))); return id && { id, p: productOf(id), name: `${own(id).name} lead`, terminal: own(id).lead }; },
    /** The piece of work an agent's own key belongs to. It opens nothing but noting a choice. */
    workOf: key => S.runs.find(r => r.key && !['merged', 'closed'].includes(r.state) && r.key.length === String(key).length && crypto.timingSafeEqual(Buffer.from(r.key), Buffer.from(String(key))))?.id || '',
    async command(key, { cmd, a, b, c }) {
      const id = Object.keys(S.own).find(k => S.own[k].key && S.own[k].key.length === String(key).length && crypto.timingSafeEqual(Buffer.from(S.own[k].key), Buffer.from(String(key)))); if (!id) return null;
      const p = await find(productOf(id)), mine = S.runs.filter(r => r.sid === id), one = mine.find(r => r.id === a);
      if (cmd === 'status') return `${p.name}: ${own(id).name}\nGoal${own(id).goalBy ? ` (written by ${own(id).goalBy}, not the owner)` : ''}: ${own(id).goal || 'not set'}\nLimits: ${own(id).limits || 'the standard ones'}\nKeep going: ${own(id).on ? 'on, so you can start work' : 'off, so work you ask for waits for the owner'}\nAgents: ${tools.map(t => `${t.id} (${t.models.slice(0, 6).map(m => `${t.id}|${m}`).join(', ')})`).join('; ')}\n\nWork:\n${mine.slice(-15).map(r => `${r.id} ${r.linked === undefined ? r.title : `${JSON.stringify(r.title)} (listed by ${r.by})`}: ${r.state}${r.pr ? `, pull request ${r.pr}` : ''} ${r.note || ''}`).join('\n') || 'none yet'}\n\nWaits for the owner, do not start: ${Object.entries(S.holds || {}).filter(([h]) => h.startsWith(p.id + '|')).map(([h, x]) => `${h.split('|')[1]} (${x.by === 'You' ? '' : 'written by ' + x.by + ': '}${JSON.stringify(x.why)})`).join('; ') || 'nothing'}\n\nIn no milestone yet, do not start unless the owner asks: ${unlisted(p).filter(c => c.status !== 'verified').map(c => `${c.id} ${c.title}`).join('; ') || 'nothing'}\n\nOpen pull requests:\n${p.prs.map(x => `${x.n} ${x.title} (${x.checks})`).join('\n') || 'none'}`;
      if (cmd === 'work') {
        if (!a?.trim() || !b?.trim()) throw new Error('Give a title and a full task.');
        const agent = c || agentOf(id); if (!HARNESS[agent.split('|')[0]]) throw new Error('No such agent. Run status to see them.');
        if (!own(id).on) { const r = { id: crypto.randomBytes(5).toString('hex'), p: p.id, sid: id, step: '', title: a.slice(0, 90), task: b, text: '', at: Date.now(), by: 'The lead', agent, state: 'proposed', url: '', note: '', pr: 0 }; S.runs.push(r); save(); return `Keep going is off, so "${r.title}" (${r.id}) waits for the owner to press Start.`; }
        if (mine.filter(r => r.by !== 'You' && Date.now() - r.at < 24 * HOUR).length >= cfg.leadStepsADay) throw new Error(`The daily limit of ${cfg.leadStepsADay} tasks is reached.`);
        const r = await start(p, { title: a.slice(0, 90), text: b }, { by: 'The lead', agent, sid: id }); if (r.state === 'failed') throw new Error(r.note); return `Started ${r.id} with ${agentName(agent)}.`;
      }
      if (cmd === 'look' && one) return one.terminal ? herdr.read(one.terminal, 60) : one.note || one.state;
      if (cmd === 'tell' && one) return this.tell(a, String(b || ''));
      throw new Error('Commands: status, work "<title>" "<task>" [agent|model], look <id>, tell <id> "<message>"');
    },
    async set(id, { goal, limits, on, agent }, by = '') {
      const p = await find(productOf(id)); if (!id.includes('#')) id = main(p); const o = { ...own(id) };
      if (typeof goal === 'string') { o.goal = goal.trim().slice(0, 1000); o.goalBy = by; }
      if (typeof limits === 'string') o.limits = limits.trim().slice(0, 1000);
      if (typeof agent === 'string') { if (!HARNESS[agent.split('|')[0]] && agent !== 'cloud') throw new Error('No such agent.'); o.agent = agent; }
      if (typeof on === 'boolean') { const why = on && cannot(p, o.agent || cfg.worker); if (why) throw new Error(why); if (on && isStrategy(id) && !o.lead) throw new Error('Start its lead first.'); if (on && !o.lead && !nextStep(p, o.goal, S.runs, o.milestone)) throw new Error('Say what the goal is first, so agents know what to work toward.'); o.on = on; }
      const turned = o.on && !own(id).on; S.own[id] = o; save();
      if (turned && o.lead) await herdr.send(o.lead, 'From the ADE: the owner turned on Keep going. Take the next step toward the goal now, within the limits, and keep going as each piece of work finishes.').catch(e => { throw new Error(`Keep going is on, but the lead could not be told. ${e.message}`); });
      if (o.on) tick().catch(e => console.error(e));
    },
    async next(id, fromGitHub, by = 'You') { const p = await find(productOf(id)); if (!id.includes('#')) id = main(p); const s = nextOf(p, id); if (!s) throw new Error('Say what the goal is first.');
      const h = holdOf(p, s); if (h) throw new Error(`"${s.title}" waits for the owner: ${h.why}`);
      if (by !== 'You') {
        // Counted across the product, so an agent cannot get more by adding projects
        const here = r => r.sid === id || r.p === p.id && (r.by.startsWith('The session ') || r.by === NOT_KNOWN), mine = S.runs.filter(r => here(r) && r.by !== 'You' && r.by !== 'The lead' && r.linked === undefined);
        if (own(id).lead) throw new Error('This project has a lead that hands out its work. Ask the owner to tell it.');
        if (mine.filter(r => Date.now() - r.at < 24 * HOUR).length >= cfg.stepsADay) throw new Error(`The daily limit of ${cfg.stepsADay} is reached for this project.`);
        if (S.runs.filter(r => here(r) && [...OPEN, 'late', 'blocked'].includes(r.state)).length >= cfg.atOnce) throw new Error(`${cfg.atOnce} pieces of work are already open in this project.`);
      }
      const r = await start(p, s, { fromGitHub, sid: id, by }); if (r.state === 'failed') throw new Error(r.note); return r; },
    async hold(pid, feature, why, by = 'You') { const p = await find(pid); if (!p.useCases.some(c => c.id === feature)) throw new Error('No such feature.'); if (by !== 'You' && S.holds?.[`${pid}|${feature}`]) throw new Error('It already waits for the owner.'); (S.holds ||= {})[`${pid}|${feature}`] = { why: String(why || 'You want to check something first').trim().slice(0, 300), by, at: Date.now() }; save(); },
    lift(pid, feature) { delete S.holds?.[`${pid}|${feature}`]; save(); },
    /** Work started somewhere else: listed, so that it is not started twice. */
    adopt(p, sid, { title, url, step, pr, by }) {
      if (S.holds?.[`${p.id}|${step.split(':')[0]}`]) throw new Error('That feature waits for the owner, so it cannot be listed as started.'); if (pr) canLink(p, pr);
      if (!/^https:\/\/claude\.ai\/code\/\w+$/.test(url)) throw new Error('Give its https://claude.ai/code/ address.'); if (S.runs.some(r => r.url === url)) throw new Error('That is already listed.');
      const r = { id: crypto.randomBytes(5).toString('hex'), p: p.id, sid, step, title: String(title).trim().slice(0, 90), text: '', task: 'Started outside the ADE.', at: Date.now(), by, agent: 'cloud', state: 'working', url, note: '', pr: 0, linked: pr }; S.runs.push(r); save(); return r;
    },
    link(p, id, n) { const r = S.runs.find(x => x.id === id && x.p === p.id && x.linked !== undefined); if (!r) throw new Error('That is not work listed with add_run.'); if (r.linked) throw new Error('It already has a pull request.'); canLink(p, n); r.linked = n; save(); },
    async work(id, title, text, fromGitHub) { const r = await start(await find(id), { title, text }, { fromGitHub }); if (r.state === 'failed') throw new Error(r.note); return `Started. ${r.url}`; },
    async fix(id, n) {
      const x = (await find(id)).prs.find(y => y.n === n); if (!x) throw new Error('That pull request is not open.');
      return this.work(id, `Fix the checks on pull request ${n}`, `The automatic checks fail on pull request ${n}, on branch ${x.branch}. Find out why and fix the cause, starting from that branch. Never weaken or skip a check to make it pass. Open a pull request that includes the original change, and say in it that it replaces pull request ${n}.`, true);
    },
    async again(id) { const r = S.runs.find(x => x.id === id && x.state === 'failed'); if (!r) throw new Error('That was already handled.'); r.state = 'closed'; const n = await start(await find(r.p), { step: r.step, title: r.title, text: r.task }, { fromGitHub: !!r.unsynced, sid: r.sid, agent: r.agent, was: r.id }); if (n.state === 'failed') throw new Error(n.note); },
    drop(id) { const r = S.runs.find(x => x.id === id && ['failed', 'late', 'working', 'asks', 'blocked', 'proposed', 'ready'].includes(x.state)); if (r) { r.state = 'closed'; tidy(r); save(); } },
    async merge(id, n) {
      const p = await find(id), pr = p.prs.find(x => x.n === n); if (!pr) throw new Error('That pull request is not open.');
      const now = JSON.parse(await run('gh', ['pr', 'view', String(n), '-R', p.repo, '--json', 'headRefOid,isDraft']));
      if (now.headRefOid !== pr.head) throw new Error('It changed since this page loaded. Look at it again first.');
      if (now.isDraft) throw new Error('It is still a draft.');
      await run('gh', ['pr', 'merge', String(n), '-R', p.repo, '--squash', '--match-head-commit', pr.head]); sources.forget(); return 'Merged.';
    },
    view: products => { sync(products); return { limits: LIMITS, stepsADay: cfg.stepsADay, agents: [...tools, ...(cfg.cloudOwners.length ? [{ id: 'cloud', name: 'Claude in the cloud', models: [] }] : [])], worker: cfg.worker, holds: Object.entries(S.holds || {}).map(([k, h]) => ({ p: k.split('|')[0], feature: k.split('|')[1], ...h, by: madeBy(h.by) })), runs: S.runs.slice(-80).map(({ text, told, moved, key, ...r }) => ({ ...r, review: current(r, products.find(p => p.id === r.p)?.prs.find(x => x.n === r.pr)), by: madeBy(r.by), who: agentName(r.agent || 'cloud') })), ...(show => ({ sessions: products.flatMap(p => scopes(p).map(sid => show(p, sid))), products: Object.fromEntries(products.map(p => [p.id, show(p, main(p))])) }))((p, sid) => ({ ...own(sid), goalBy: madeBy(own(sid).goalBy), key: undefined, id: sid, p: p.id, strategy: isStrategy(sid), agent: agentOf(sid), cannot: cannot(p, agentOf(sid)), next: nextOf(p, sid)?.title || '', held: holdOf(p, nextOf(p, sid)), heldBy: held(p).find(x => x.h === holdOf(p, nextOf(p, sid)))?.c.id || '' })) }; },
  };
}
