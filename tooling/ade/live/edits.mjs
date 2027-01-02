// Changes to what the ADE itself keeps: checklists, decisions, and what is saved for later.
// The person makes them by pressing a button or by telling an assistant, which uses the same tools through MCP.
// They happen at once, because every one is written down and can be undone. Nothing here runs or sends anything.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { bare, recheck, wrote } from './guides.mjs';
import { serviceEntry } from './inventory.mjs';
import { madeBy } from './outside.mjs';

const id = () => crypto.randomBytes(4).toString('hex'), copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x)), cut = (s, n) => String(s).trim().slice(0, n);
const obj = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false }), str = description => ({ type: 'string', description }), strs = description => ({ type: 'array', items: { type: 'string' }, description });
const need = (x, what) => { if (!x) throw new Error(`There is no such ${what}. Use an ID you were given.`); return x; };
const list = (v, n = 12) => { if (!Array.isArray(v) || v.some(x => typeof x !== 'string')) throw new Error('Give a list of texts.'); return v.map(x => cut(x, 600)).filter(Boolean).slice(0, n); };
function when(until) { if (!until) return 0; const t = Date.parse(/^\d{4}-\d\d-\d\d$/.test(until) ? until + 'T08:00' : until); if (!t || t < Date.now()) throw new Error('Give a date to come, such as 2027-01-15, or leave it out.'); return t; }

export function makeEdits(cfg, { guides, sources }) {
  const file = path.join(cfg.data, 'edits.json'); fs.mkdirSync(cfg.data, { recursive: true, mode: 0o700 });
  const E = { decisions: {}, added: [], later: {}, services: [], log: [], ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}) };
  const save = () => { fs.writeFileSync(file + '.new', JSON.stringify(E), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  const kinds = {
    guide: { get: k => { const g = guides().get(k); return g && { steps: g.steps.map(s => s.private ? { ...s, blocks: 'private', values: {} } : s), tell: g.tell, title: g.title }; }, set: (k, v) => { const g = guides().get(k); if (!g || !v) throw new Error('That checklist is gone.'); const now = new Map(g.steps.map(s => [s.id, s])), asks = new Map(g.steps.map(s => [s.id, s.asks])); Object.assign(g, v); for (const s of g.steps) { s.asks = asks.get(s.id) || s.asks; if (s.blocks === 'private') Object.assign(s, { blocks: now.get(s.id)?.blocks || [], values: now.get(s.id)?.values || {} }); } recheck(g); guides().save(); } },
    decision: { get: k => E.decisions[k], set: (k, v) => { if (v) E.decisions[k] = v; else delete E.decisions[k]; } },
    added: { get: k => E.added.find(d => d.id === k), set: (k, v) => { E.added = E.added.filter(d => d.id !== k); if (v) E.added.push(v); } },
    later: { get: k => E.later[k], set: (k, v) => { if (v) E.later[k] = v; else delete E.later[k]; } },
    service: { get: k => E.services.find(x => x.id === k), set: (k, v) => { E.services = E.services.filter(x => x.id !== k); if (v) E.services.push(v); } },
  };
  /** Make one change, and keep how it was. */
  function change(ctx, kind, key, text, make) {
    const before = copy(kinds[kind].get(key)); try { make(); if (kind === 'guide') guides().save(); } catch (e) { try { kinds[kind].set(key, before); } catch { /* the first error says what went wrong */ } throw e; } // nothing half done
    const e = { id: id(), at: Date.now(), by: ctx.by, text, kind, key, before: before ?? null }; E.log.push(e); E.log = E.log.slice(-200); save(); ctx.note?.(e.id); return text;
  }
  const mineOnly = (ctx, g) => { if (ctx.agent && g.from && g.from !== ctx.agent) throw new Error('Another agent built that list, and it waits for the answer.'); return true; };
  const stepOf = (ctx, sid) => { for (const g of guides().all()) if (!ctx.guide || g.id === ctx.guide) { const s = g.steps.find(x => x.id === sid); if (s) return mineOnly(ctx, g) && [g, s]; } need(null, 'step'); };
  /** A command the agent did not write is kept apart, so it can be copied but never run with one press. */
  const commands = (g, s, v) => { const L = list(v).map(bare).filter(c => c && !c.includes('\n')), whole = wrote(g.source || ''); s.commands = L.filter(whole); s.suggested = L.filter(c => !s.commands.includes(c)); };
  const STEP = { title: str('Starts with a verb'), actions: strs('Short things to do, in order'), commands: strs('Terminal commands'), works: str('How they can tell it worked') };
  const fill = (g, s, a) => { if (a.title) s.title = cut(a.title, 120); if (a.actions) s.actions = list(a.actions); if (a.commands) commands(g, s, a.commands); if (a.works !== undefined) s.works = cut(a.works, 400); };

  const TOOLS = {
    change_step: ['Change one step of a checklist. Give only what changes.', obj({ step: str('Step ID'), ...STEP, done: { type: 'boolean' } }, ['step']), (ctx, a) => { const [g, s] = stepOf(ctx, a.step), was = s.title; return change(ctx, 'guide', g.id, typeof a.done === 'boolean' && Object.keys(a).length === 2 ? `Marked "${was}" ${a.done ? 'done' : 'not done'}` : `Changed the step "${was}"`, () => { fill(g, s, a); if (typeof a.done === 'boolean') s.done = a.done; }); }],
    add_step: ['Add a step to a checklist.', obj({ list: str('Checklist ID'), after: str('Step ID to put it after. Leave out to put it first'), ...STEP }, ['list', 'title']), (ctx, a) => { const g = need(guides().all().find(x => x.id === a.list && (!ctx.guide || x.id === ctx.guide)), 'checklist'), s = mineOnly(ctx, g) && { id: id(), title: '', actions: [], commands: [], links: [], works: '', done: false, asks: [] }; return change(ctx, 'guide', g.id, `Added the step "${cut(a.title, 120)}"`, () => { fill(g, s, a); g.steps.splice(a.after ? g.steps.indexOf(stepOf(ctx, a.after)[1]) + 1 : 0, 0, s); }); }],
    remove_step: ['Remove a step from a checklist for good. To only postpone it, use save_for_later.', obj({ step: str('Step ID') }, ['step']), (ctx, a) => { const [g, s] = stepOf(ctx, a.step); return change(ctx, 'guide', g.id, `Removed the step "${s.title}"`, () => { g.steps = g.steps.filter(x => x !== s); }); }],
    save_for_later: ['Put a step, a checklist, or an open chat\'s question away, so it stops asking for attention. It comes back on the date, or when the person brings it back.', obj({ item: str('Step, checklist or chat ID'), until: str('Date it comes back, such as 2027-01-15. Leave out if they gave none') }, ['item']), async (ctx, a) => {
      const until = when(a.until), tail = until ? `, back on ${new Date(until).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : '';
      for (const g of guides().all()) { const s = g.steps.find(x => x.id === a.item); if (s) { stepOf(ctx, s.id); return change(ctx, 'guide', g.id, `Saved "${s.title}" for later${tail}`, () => { s.later = { until }; }); } }
      const g = guides().get(a.item); if (g && (!ctx.guide || g.id === ctx.guide)) return change(ctx, 'later', 'guide:' + g.id, `Saved "${g.title}" for later${tail}`, () => { E.later['guide:' + g.id] = { until }; });
      const c = need(!ctx.guide && (await sources().state()).chats.find(x => x.id === a.item), 'step, checklist or chat'); return change(ctx, 'later', 'chat:' + c.id, `Saved the question from "${c.name}" for later${tail}`, () => { E.later['chat:' + c.id] = { until, at: c.at }; });
    }],
    bring_back: ['Bring back something that was saved for later.', obj({ item: str('Step, checklist or chat ID') }, ['item']), (ctx, a) => {
      for (const g of guides().all()) { const s = g.steps.find(x => x.id === a.item); if (s) { stepOf(ctx, s.id); return change(ctx, 'guide', g.id, `Brought back "${s.title}"`, () => { delete s.later; }); } }
      const k = need(Object.keys(E.later).find(x => x.split(':')[1] === a.item && (!ctx.guide || a.item === ctx.guide)), 'saved item'); return change(ctx, 'later', k, 'Brought it back', () => { delete E.later[k]; });
    }],
    change_decision: ['Correct a recorded decision, or say it no longer holds. The chat it came from stays as it was.', obj({ decision: str('Decision ID'), text: str('The decision as it should read now'), state: { type: 'string', enum: ['holds', 'reversed', 'removed'], description: 'reversed: they changed their mind. removed: it was never a decision' } }, ['decision']), async (ctx, a) => {
      const d = need((await sources().state()).decisions.find(x => x.id === a.decision), 'decision'), own = E.added.some(x => x.id === d.id), kind = own ? 'added' : 'decision', text = a.text ? cut(a.text, 600) : '';
      if (!text && !a.state) throw new Error('Say what to change.');
      return change(ctx, kind, d.id, a.state === 'removed' ? `Removed the decision "${cut(d.text, 90)}"` : a.state === 'reversed' ? `Marked "${cut(d.text, 90)}" as no longer true` : `Changed the decision to "${cut(text || d.text, 90)}"`, () => { const x = { ...(kinds[kind].get(d.id) || { was: d.text }), ...(text && { text }), ...(a.state && { state: a.state === 'holds' ? '' : a.state }), editedBy: ctx.agent ? ctx.by : '' }; if (own && text && ctx.agent) x.by = ctx.by; kinds[kind].set(d.id, x); });
    }],
    add_decision: ['Record a decision the person just made.', obj({ product: str('Product ID, or "" for none'), text: str('The decision, in one sentence') }, ['text']), async (ctx, a) => {
      if (a.product) need((await sources().state()).products.find(p => p.id === a.product), 'product'); const d = { id: 'own-' + id(), p: a.product || '', text: cut(a.text, 600), at: Date.now(), by: ctx.agent ? ctx.by : 'You', chat: '', chatName: '' };
      return change(ctx, 'added', d.id, `Recorded the decision "${cut(d.text, 90)}"`, () => { E.added.push(d); });
    }],
    record_service: ['Write down an outside service a product uses, such as a secrets manager or a bank-data provider: the account it runs under, its plan and what it is for. Use it for what the ADE cannot look up. Give names only, never a key, token or password. Writing the same service again changes it.', obj({ product: str('Product ID'), service: str('The service, such as "Cloudflare" or "1Password"'), account: str('The account\'s name or ID'), plan: str('The plan, only as the person said it'), purpose: str('What the product uses it for'), url: str('The https address of the service\'s own page for that account') }, ['product', 'service']), async (ctx, a) => {
      need((await sources().state()).products.find(p => p.id === a.product), 'product'); const e = serviceEntry(a), was = E.services.find(x => x.p === a.product && x.service.toLowerCase() === e.service.toLowerCase());
      const x = { ...was, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v)), id: was?.id || 'svc-' + id(), p: a.product, at: Date.now(), by: ctx.agent ? ctx.by : 'You' };
      return change(ctx, 'service', x.id, `${was ? 'Changed' : 'Wrote down'} ${e.service}${e.account ? `, account ${e.account}` : ''}${e.plan ? `, plan ${e.plan}` : ''}`, () => kinds.service.set(x.id, x));
    }],
    remove_service: ['Remove a service that was written down with record_service.', obj({ product: str('Product ID'), service: str('The service, as it was written down') }, ['product', 'service']), (ctx, a) => {
      const x = need(E.services.find(y => y.p === a.product && y.service.toLowerCase() === String(a.service).trim().toLowerCase()), 'written-down service'); return change(ctx, 'service', x.id, `Removed ${x.service}`, () => kinds.service.set(x.id, null));
    }],
  };
  return {
    /** The tools one assistant may use. With ctx.guide it can touch that checklist only. */
    tools: ctx => Object.fromEntries(Object.entries(TOOLS).filter(([k]) => !ctx.guide || !/decision|service/.test(k)).map(([k, [d, shape, run]]) => [k, [d, shape, async a => `${await run(ctx, a)}. The person can undo it.`]])),
    async call(name, args) { if (!Object.hasOwn(TOOLS, name) || !args || typeof args !== 'object') throw new Error('No such change.'); let made = ''; const done = await TOOLS[name][2]({ by: 'You', note: x => { made = x; } }, args); return { done, id: made }; },
    undo(eid) { const e = E.log.find(x => x.id === eid && !x.undone); if (!e) throw new Error('That was already undone.'); if (E.log.some(x => x.at >= e.at && x !== e && !x.undone && x.kind === e.kind && x.key === e.key && E.log.indexOf(x) > E.log.indexOf(e))) throw new Error('Undo the newer change to the same thing first.'); kinds[e.kind].set(e.key, copy(e.before) ?? undefined); e.undone = true; save(); },
    /** Steps an undo could bring back. Private ones hold no pieces here. */
    steps: () => E.log.filter(e => e.kind === 'guide' && !e.undone).flatMap(e => e.before?.steps || []),
    /** Records from the chats, with the person's corrections on top. A correction only holds for the text it was made on. */
    decisions: L => [...L.flatMap(d => { const x = E.decisions[d.id]; return !x || x.was !== d.text ? [d] : x.state === 'removed' ? [] : [{ ...d, text: x.text || d.text, state: x.state || '', edited: !!x.text, editedBy: x.editedBy || '', by: x.text && x.editedBy || d.by }]; }), ...E.added.filter(d => d.state !== 'removed')].map(d => ({ ...d, by: madeBy(d.by), ...(d.editedBy && { editedBy: madeBy(d.editedBy) }) })).sort((a, b) => b.at - a.at),
    /** Services the person or an agent wrote down, for the inventory. */
    services: () => E.services,
    view: () => ({ later: Object.fromEntries(Object.entries(E.later).filter(([, v]) => !v.until || v.until > Date.now())), log: E.log.slice(-60).map(({ before, kind, key, ...e }) => e) }),
  };
}
