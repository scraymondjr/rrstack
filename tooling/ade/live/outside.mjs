// The door for all of the person's agents: any Claude Code chat, Codex or other agent on this computer. No key.
// The app works out which chat is calling, so its changes carry its name and answers go back to it.
// Agents can look, plan and start work here. Merging, approving, launching, Keep going and terminals stay buttons in the app.
import { STEP } from './blocks.mjs';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const S = d => ({ type: 'string', description: d }), obj = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const cut = (s, n) => String(s || '').trim().slice(0, n);
const PRODUCT = S('Product ID from briefing'), PROJECT = S('Project ID from status. Leave out for the main one');

/** What to call a caller no open chat was found for. A tool such as python or node says nothing about who ran it, and neither does a bare version number. Capitals count: "Go" is a chat's name, "go" is the program. */
export const NOT_KNOWN = 'An agent, chat not known', TOOL = /^(?:(?:[Pp]ython|ipython|pypy|node|nodejs|deno|bun|bunx|npm|npx|tsx|uv|uvx|ruby|perl|php|java|go|curl|wget|http|bash|zsh|sh|dash|ksh|tcsh|fish|pwsh|osascript|env|[Mm]ain[Tt]hread)?[\d.]*t?(?:-intel64)?(?:\.exe)?|[Aa]n agent)$/;
/** The same for who made an older record, which may still hold such a name. */
export const madeBy = by => TOOL.test((String(by || '').match(/^The session "(.*)"$/) || [])[1] ?? '-') ? NOT_KNOWN : by;

const LSOF = ['/usr/sbin/lsof', '/usr/bin/lsof'].find(f => fs.existsSync(f)) || 'lsof'; // Mac, then Linux
/** The program at the other end of a connection to `to` on this computer, or null. */
export const programAt = (port, to) => new Promise(ok => execFile(LSOF, ['-nP', '-a', `-iTCP@127.0.0.1:${+port}`, '-sTCP:ESTABLISHED', '-Fpcn'], { timeout: 5000 }, (e, out) => {
  let pid = 0, name = ''; const hits = new Map(); for (const l of String(out || '').split('\n')) { if (l[0] === 'p') pid = +l.slice(1); else if (l[0] === 'c') name = l.slice(1); else if (l === `n127.0.0.1:${+port}->127.0.0.1:${+to}`) hits.set(pid, { pid, name }); } if (hits.size !== 1) return ok(null); const [hit] = hits.values(); execFile('/bin/ps', ['-o', 'lstart=', '-p', String(hit.pid)], { timeout: 5000, env: { LC_ALL: 'C' } }, (e, at) => { const since = Date.parse(at); ok(since ? { ...hit, since } : null); }); // shared by two programs: cannot tell
}));
/** The programs that started this one, nearest first. */
const startedBy = pid => new Promise(ok => execFile('/bin/ps', ['-A', '-o', 'pid=', '-o', 'ppid='], { timeout: 5000, maxBuffer: 8e6, env: { LC_ALL: 'C' } }, (e, out) => {
  if (e) return ok(null); const up = new Map(String(out || '').trim().split('\n').map(l => l.trim().split(/\s+/).map(Number))), L = []; while (L.length < 12 && up.get(pid) > 1) L.push(pid = up.get(pid)); ok(L);
}));

export function makeOutside(cfg, { sources, drive, guides = null, edits = null, launch = null, work = null, reads = {} }) {
  const file = path.join(cfg.data, 'access.json'); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 });
  const A = { log: fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).log || [] : [] };
  const notChat = new Map(); // programs looked up in the last minute that are not open chats
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(A), { mode: 0o600 }); fs.renameSync(file + '.new', file); };

  /** `who` is { id, name, chat }. */
  function tools(who) {
    const by = who.name === NOT_KNOWN ? NOT_KNOWN : `The session "${who.name}"`;
    const product = async id => { const s = await sources.state(), p = s.products.find(x => x.id === id); if (!p) throw new Error('No such product. Use an ID from briefing.'); return [p, drive.view(s.products)]; };
    const project = (p, v, id) => { const L = v.sessions.filter(x => x.p === p.id && !x.strategy), d = id ? L.find(x => x.id === id) : L[0]; if (!d) throw new Error('No such project. Use an ID from status.'); return d; };
    const feature = (p, id) => { const c = p.useCases.find(x => x.id === id); if (!c) throw new Error('No such feature. Use its ID, such as UC-01.'); return c; };
    const T = {
      ...reads,
      status: ['One product\'s projects, goals, next steps, work, waiting points and open pull requests, with their IDs.', obj({ product: PRODUCT }, ['product']), async a => {
        const [p, v] = await product(a.product), R = v.runs.filter(r => r.p === p.id).slice(-15), W = v.holds.filter(h => h.p === p.id);
        return `# ${p.name} (product ${p.id})\n${v.sessions.filter(d => d.p === p.id && !d.strategy).map(d => `## Project ${d.id}: ${d.name}\nGoal: ${d.goal || 'not set'}\nNext step: ${d.next || 'none: set a goal first'}${d.held ? ' (waits for the owner)' : ''}\nKeep going: ${d.on ? 'on' : 'off'}${d.lead ? '. It has a lead that hands out its work' : ''}${d.cannot ? `\nAgents cannot work on it: ${d.cannot}` : ''}`).join('\n')}\n\nWork:\n${R.map(r => `- ${r.id} "${r.title}": ${r.state}${r.pr ? `, pull request ${r.pr}` : ''}, started by ${r.by}. ${cut(r.note, 200)}`).join('\n') || '- none'}\n\nWaits for the owner before starting:\n${W.map(h => `- ${h.feature}: ${h.why}`).join('\n') || '- nothing'}\n\nOpen pull requests:\n${p.prs.map(x => `- ${x.n} ${x.title}: ${x.checks}${x.draft ? ', draft' : ''}`).join('\n') || '- none'}`;
      }],
      add_project: ['Add a project to a product. Each has its own goal and agents.', obj({ product: PRODUCT, name: S('A short name'), goal: S('The outcome wanted, and how to tell it is reached'), milestone: S('Milestone ID it covers, if any') }, ['product', 'name']), async a => { const [p] = await product(a.product); return `Added the project "${cut(a.name, 80)}" to ${p.name} (${await drive.addProject(p.id, a, by)}).`; }],
      set_goal: ['Set what a project should reach. Replaces its goal.', obj({ product: PRODUCT, project: PROJECT, goal: S('The outcome wanted, and how to tell it is reached') }, ['product', 'goal']), async a => { const [p, v] = await product(a.product), d = project(p, v, a.project); await drive.set(d.id, { goal: a.goal }, by); return `Set the goal of ${p.name}, ${d.name}. It was: ${d.goal || 'not set'}`; }],
      start_next: ['Start an agent on a project\'s next step. It ends at a pull request. The daily limit applies.', obj({ product: PRODUCT, project: PROJECT }, ['product']), async a => {
        const [p, v] = await product(a.product), d = project(p, v, a.project); if (!d.next) throw new Error('It has no next step. Set a goal first.');
        const r = await drive.next(d.id, false, by); return `Started "${r.title}" in ${p.name} (${r.id}). ${r.url}`;
      }],
      add_run: ['List work that was already started somewhere else, such as a Claude cloud session, so it shows here and is not started twice.', obj({ product: PRODUCT, project: PROJECT, title: S('What it does, in a few words'), url: S('Its https://claude.ai/code/ address'), feature: S('Feature ID it builds, such as UC-01'), pull_request: S('Its pull request number, if open') }, ['product', 'title', 'url']), async a => {
        const [p, v] = await product(a.product), d = project(p, v, a.project), c = a.feature && feature(p, a.feature); const r = drive.adopt(p, d.id, { title: a.title, url: a.url, step: c ? `${c.id}:${c.status}` : '', pr: +a.pull_request || 0, by }); return `Listed "${r.title}" in ${p.name} (${r.id}).`;
      }],
      link_pull_request: ['Say which pull request belongs to work listed with add_run.', obj({ product: PRODUCT, run: S('ID from status'), pull_request: S('Its number') }, ['product', 'run', 'pull_request']), async a => { const [p] = await product(a.product); drive.link(p, a.run, +a.pull_request); return `Linked pull request ${+a.pull_request} in ${p.name}.`; }],
      wait_for_owner: ['Stop a feature from being started until the owner has checked something. Only the owner can lift it.', obj({ product: PRODUCT, feature: S('Feature ID that must wait, such as UC-02'), why: S('What the owner has to check first, in one sentence') }, ['product', 'feature', 'why']), async a => { const [p] = await product(a.product), c = feature(p, a.feature); await drive.hold(p.id, c.id, a.why, by); return `"${c.title}" in ${p.name} now waits for the owner.`; }],
    };
    if (launch) T.propose_launch = ['Ask the owner to put a product\'s newest version online. It prepares a card with the exact commit and command, and nothing starts until the owner presses it. Use this instead of a step that says to run a command.', obj({ product: PRODUCT }, ['product']), async a => launch.ask((await product(a.product))[0], by)];
    if (work) T.note_choice = ['Note a real choice you just made between ways to do your work, so the owner sees what you chose and why. Only real choices, at the moment you make them, never routine steps.', obj({ what: S('What you chose, in a few plain words'), why: S('The reason, in one sentence'), instead_of: S('What you turned down, if anything'), based_on: { type: 'array', items: { type: 'string' }, description: 'What it rests on: "task", file paths, decision IDs, chat IDs or web addresses' }, run: S('The ID of your piece of work, if the ADE gave you one. Leave out for an open chat') }, ['what', 'why']), a => work.note(who.chat, a)];
    if (guides) Object.assign(T, {
      ask_owner: ['Build steps the owner must do by hand, out of ready pieces: pictures, QR codes, checklists, choices, answer boxes and more. Use this instead of listing steps in chat. To put a product online, use propose_launch, not a step with a command to run. Their answers come back as data.', { type: 'object', additionalProperties: false, required: ['product', 'title', 'steps'], properties: { product: PRODUCT, title: S('What the whole list achieves, under 9 words'), why: S('One sentence on what it unlocks'), steps: { type: 'array', items: STEP, description: '1 to 12 steps' } } }, async a => {
        const [p] = await product(a.product), c = who.chat; if (!who.id) throw new Error('The app could not tell which agent is asking, so answers could not come back. Try again.'); // only ever the chat that is calling
        return JSON.stringify(guides().show(who.id, { p: p.id, chat: c?.id || '', name: who.name, dir: p.dir }, a)) + (c ? ' Answers will be sent to your chat.' : ' Read the answers with read_answers.');
      }],
      change_asked: ['Change a step you built with ask_owner, or mark it done when you can see that it is.', { type: 'object', additionalProperties: false, required: ['step'], properties: { step: S('Step ID'), title: S('New title'), blocks: STEP.properties.blocks, private: STEP.properties.private, done: { type: 'boolean' } } }, async a => `Changed "${guides().change(who.id, a.step, a)}".`],
      remove_asked: ['Remove a step or a list you built with ask_owner.', obj({ id: S('Step or list ID') }, ['id']), async a => { guides().remove(who.id, a.id); return 'Removed.'; }],
      read_answers: ['The steps you built with ask_owner, whether they are done, and what the owner answered.', obj({ list: S('List ID. Leave out for all') }, []), async a => JSON.stringify(guides().read(who.id, a.list))],
    });
    if (edits) Object.assign(T, edits.tools({ by, agent: who.id || 'unknown', note() {} }));
    const quiet = n => Object.hasOwn(reads, n) || ['status', 'read_answers', 'note_choice'].includes(n), fits = (v, t) => t === 'array' ? Array.isArray(v) : typeof v === t;
    return Object.fromEntries(Object.entries(T).map(([n, [d, shape, run]]) => [n, [d, shape, async a => {
      const note = (text, no = false) => { if (quiet(n)) return; A.log.push({ at: Date.now(), name: who.name, ...(who.chat && { chat: who.chat.id }), p: typeof a.product === 'string' ? cut(a.product, 100) : who.chat?.p || '', text: cut(text, 400), ...(no && { no }) }); A.log = [...A.log.filter(e => !e.no).slice(-200), ...A.log.filter(e => e.no).slice(-50)].sort((x, y) => x.at - y.at); save(); };
      try { for (const [x, v] of Object.entries(a)) if (!fits(v, shape.properties[x]?.type)) throw new Error(`"${x}" must be ${shape.properties[x]?.type || 'left out'}.`); const r = await run(a); note(n === 'ask_owner' ? `Asked you to: ${a.title}` : r); return r; } catch (e) { note(`Did not work: ${n}. ${e.message}`, true); throw e; }
    }]]));
  }
  return {
    tools,
    /** Who is calling: the open chat that made the connection or started the program that did, otherwise the program's name. */
    async caller(program) {
      const open = (await sources.state()).chats; let c = program && open.find(x => x.pid === program.pid);
      if (program && !c && !(Date.now() - notChat.get(program.pid) < 60_000)) {
        const [L, up] = await Promise.all([sources.freshChats(), startedBy(program.pid)]); // read now, so a chat opened a moment ago is not taken for the one that started it
        const failed = !up || !L.length && open.length; c = [program.pid, ...up || []].map(pid => (L.length ? L : open).find(x => x.pid === pid)).find(Boolean); c = c && open.find(x => x.id === c.id) || c; if (!c && !failed) notChat.set(program.pid, Date.now());
      }
      const said = cut(String(c?.name || program?.name || '').replace(/["\u0000-\u001f\u007f]/g, ' '), 60), name = c ? said || 'Unnamed chat' : TOOL.test(said) ? NOT_KNOWN : said;
      return { id: c ? 'agent:' + c.id : program ? `agent:${said}:${program.pid}:${program.since || ''}` : '', name, chat: c || null };
    },
    view: () => ({ log: A.log.map(e => !e.chat && TOOL.test(e.name) ? { ...e, name: NOT_KNOWN } : e) }),
  };
}
