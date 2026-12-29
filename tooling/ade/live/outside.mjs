// A door for the person's other agent sessions, such as a Claude Code chat in a product's own folder.
// The person gives each one its own key, for the products they pick, and can take it back. Only a fingerprint of
// the key is kept here. A session can look, set a goal and start work, within the same limits as everything else.
// It cannot merge, approve, publish, turn on Keep going, use a terminal, or change its own access.
import { STEP } from './blocks.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const S = d => ({ type: 'string', description: d }), obj = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const print = key => crypto.createHash('sha256').update(key).digest('hex'), cut = (s, n) => String(s || '').trim().slice(0, n);
const PRODUCT = S('Product ID from status'), PROJECT = S('Project ID from status. Leave out for the main one');

export function makeOutside(cfg, { sources, drive, guides = null }) {
  const file = path.join(cfg.data, 'access.json'); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 });
  const A = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { keys: [], log: [] };
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(A), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  const find = key => { const p = Buffer.from(print(String(key))); return A.keys.find(k => crypto.timingSafeEqual(Buffer.from(k.print), p)); };

  function tools(k) {
    const by = `The session "${k.name}"`;
    const product = async id => { const s = await sources.state(), p = k.products.includes(id) && s.products.find(x => x.id === id); if (!p) throw new Error(`This key does not open that product. It opens: ${k.products.join(', ')}.`); return [p, drive.view(s.products)]; };
    const project = (p, v, id) => { const L = v.sessions.filter(x => x.p === p.id && !x.strategy), d = id ? L.find(x => x.id === id) : L[0]; if (!d) throw new Error('No such project. Use an ID from status.'); return d; };
    const feature = (p, id) => { const c = p.milestones.flatMap(m => m.cases).find(x => x.id === id); if (!c) throw new Error('No such feature. Use its ID, such as UC-01.'); return c; };
    const T = {
      status: ['Goals, next steps, work, waiting points and pull requests, for the products this key opens. Start here.', obj({ product: S('Product ID. Leave out for all of them') }, []), async a => {
        const out = []; for (const id of a.product ? [a.product] : k.products) {
          const [p, v] = await product(id), R = v.runs.filter(r => r.p === p.id).slice(-15), W = v.holds.filter(h => h.p === p.id);
          out.push(`# ${p.name} (product ${p.id})\n${v.sessions.filter(d => d.p === p.id && !d.strategy).map(d => `## Project ${d.id}: ${d.name}\nGoal: ${d.goal || 'not set'}\nNext step: ${d.next || 'none: set a goal first'}${d.held ? ' (waits for the owner)' : ''}\nKeep going: ${d.on ? 'on' : 'off'}${d.lead ? '. It has a lead that hands out its work' : ''}${d.cannot ? `\nAgents cannot work on it: ${d.cannot}` : ''}`).join('\n')}\n\nWork:\n${R.map(r => `- ${r.id} "${r.title}": ${r.state}${r.pr ? `, pull request ${r.pr}` : ''}, started by ${r.by}. ${cut(r.note, 200)}`).join('\n') || '- none'}\n\nWaits for the owner before starting:\n${W.map(h => `- ${h.feature}: ${h.why}`).join('\n') || '- nothing'}\n\nOpen pull requests:\n${p.prs.map(x => `- ${x.n} ${x.title}: ${x.checks}${x.draft ? ', draft' : ''}`).join('\n') || '- none'}`);
        } return out.join('\n\n');
      }],
      set_goal: ['Set what a project should reach. Replaces its goal.', obj({ product: PRODUCT, project: PROJECT, goal: S('The outcome wanted, and how to tell it is reached') }, ['product', 'goal']), async a => { const [p, v] = await product(a.product), d = project(p, v, a.project); await drive.set(d.id, { goal: a.goal }, by); return `Set the goal of ${p.name}, ${d.name}. It was: ${d.goal || 'not set'}`; }],
      start_next: ['Start an agent on a project\'s next step. It ends at a pull request. The daily limit applies.', obj({ product: PRODUCT, project: PROJECT }, ['product']), async a => {
        const [p, v] = await product(a.product), d = project(p, v, a.project); if (!d.next) throw new Error('It has no next step. Set a goal first.');
        const r = await drive.next(d.id, false, by, k.id); return `Started "${r.title}" in ${p.name} (${r.id}). ${r.url}`;
      }],
      add_run: ['List work that was already started somewhere else, such as a Claude cloud session, so it shows here and is not started twice.', obj({ product: PRODUCT, project: PROJECT, title: S('What it does, in a few words'), url: S('Its https://claude.ai/code/ address'), feature: S('Feature ID it builds, such as UC-01'), pull_request: S('Its pull request number, if open') }, ['product', 'title', 'url']), async a => {
        const [p, v] = await product(a.product), d = project(p, v, a.project), c = a.feature && feature(p, a.feature); const r = drive.adopt(p, d.id, { title: a.title, url: a.url, step: c ? `${c.id}:${c.status}` : '', pr: +a.pull_request || 0, by, from: k.id }); return `Listed "${r.title}" in ${p.name} (${r.id}).`;
      }],
      link_pull_request: ['Say which pull request belongs to work you listed.', obj({ product: PRODUCT, run: S('ID from status'), pull_request: S('Its number') }, ['product', 'run', 'pull_request']), async a => { const [p] = await product(a.product); drive.link(p, a.run, +a.pull_request, k.id); return `Linked pull request ${+a.pull_request} in ${p.name}.`; }],
      wait_for_owner: ['Stop a feature from being started until the owner has checked something. Only the owner can lift it.', obj({ product: PRODUCT, feature: S('Feature ID that must wait, such as UC-02'), why: S('What the owner has to check first, in one sentence') }, ['product', 'feature', 'why']), async a => { const [p] = await product(a.product), c = feature(p, a.feature); await drive.hold(p.id, c.id, a.why, by); return `"${c.title}" in ${p.name} now waits for the owner.`; }],
    };
    if (guides) Object.assign(T, {
      ask_owner: ['Build steps the owner must do by hand, out of ready pieces: pictures, QR codes, checklists, choices, answer boxes and more. Use this instead of listing steps in chat. Their answers come back as data.', { ...obj({ product: PRODUCT, title: S('What the whole list achieves, under 9 words'), why: S('One sentence on what it unlocks'), chat: S('The name of your own chat as the ADE shows it. Answers are then sent there. Leave out to read them with read_steps') }, ['product', 'title', 'steps']), properties: { product: PRODUCT, title: S('What the whole list achieves, under 9 words'), why: S('One sentence on what it unlocks'), chat: S('The name of your own chat as the ADE shows it, so that answers are sent there. Leave out to read them with read_steps'), steps: { type: 'array', items: STEP, description: '1 to 12 steps' } } }, async a => {
        const [p] = await product(a.product), c = a.chat && (await sources.state()).chats.find(x => x.name === a.chat && k.products.includes(x.p)); if (a.chat && !c) throw new Error('No open chat of that name in the products this key opens.');
        return JSON.stringify(guides().show(k.id, { p: p.id, chat: c?.id || '', name: c?.name || k.name, dir: p.dir }, a));
      }],
      change_step: ['Change a step you built, or mark it done when you can see that it is.', { type: 'object', additionalProperties: false, required: ['step'], properties: { step: S('Step ID'), title: S('New title'), blocks: STEP.properties.blocks, private: STEP.properties.private, done: { type: 'boolean' } } }, async a => `Changed "${guides().change(k.id, a.step, a)}".`],
      remove_steps: ['Remove a step or a list you built.', obj({ id: S('Step or list ID') }, ['id']), async a => { guides().remove(k.id, a.id); return 'Removed.'; }],
      read_steps: ['The steps you built, whether they are done, and what the owner answered.', obj({ list: S('List ID. Leave out for all') }, []), async a => JSON.stringify(guides().read(k.id, a.list))],
    });
    const quiet = n => ['status', 'read_steps'].includes(n), fits = (v, t) => t === 'array' ? Array.isArray(v) : typeof v === t;
    return Object.fromEntries(Object.entries(T).map(([n, [d, shape, run]]) => [n, [d, shape, async a => {
      const note = (text, no = false) => { k.at = Date.now(); if (!quiet(n)) { A.log.push({ at: k.at, name: k.name, key: k.id, p: k.products.includes(a.product) ? a.product : k.products[0], text: cut(text, 400), ...(no && { no }) }); A.log = [...A.log.filter(e => !e.no).slice(-200), ...A.log.filter(e => e.no).slice(-50)].sort((x, y) => x.at - y.at); } save(); };
      try { for (const [x, v] of Object.entries(a)) if (!fits(v, shape.properties[x]?.type)) throw new Error(`"${x}" must be ${shape.properties[x]?.type || 'left out'}.`); if (!quiet(n) && A.log.filter(e => !e.no && e.key === k.id && Date.now() - e.at < 3600_000).length >= 20) throw new Error('That is 20 changes in an hour, the most a session can make.'); const r = await run(a); note(n === 'ask_owner' ? `Asked you to: ${a.title}` : r); return r; } catch (e) { note(`Refused: ${n}. ${e.message}`, true); throw e; }
    }]]));
  }
  return {
    knows: key => !!find(key), tools: key => tools(find(key)),
    /** The key is returned once and never kept. */
    async issue(name, products) {
      name = cut(name, 60); if (!name) throw new Error('Give the session a name.'); const real = (await sources.state()).products.map(p => p.id);
      if (!Array.isArray(products) || !products.length || products.some(p => !real.includes(p))) throw new Error('Pick at least one product.');
      const key = 'ade_' + crypto.randomBytes(32).toString('hex'); A.keys.push({ id: crypto.randomBytes(5).toString('hex'), name, products: [...new Set(products)], print: print(key), made: Date.now(), at: 0 }); save(); return key;
    },
    revoke(id) { A.keys = A.keys.filter(k => k.id !== id); save(); },
    view: () => ({ keys: A.keys.map(({ print, ...k }) => k), log: A.log }),
  };
}
