// The live ADE: the approved screens over real records, and the chief of staff.
// Looking is free. Anything that reaches an agent needs the person's click, which carries this run's token.
import { execFile } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig, makeSources } from './sources.mjs';
import { STEP } from './blocks.mjs';
import { makeOutside, programAt } from './outside.mjs';
import { makeChief, speak } from './chief.mjs';
import { makeDrive } from './drive.mjs';
import { makeDigest } from './digest.mjs';
import { forPhone, makeGuides } from './guides.mjs';
import { makeTraces } from './trace.mjs';
import { makeAgents } from './agents.mjs';
import { makeLive } from './live.mjs';
import { makeInventory } from './inventory.mjs';
import { makeWhy } from './why.mjs';
import { makePast, safe } from './past.mjs';
import { connect, productOf } from './map.mjs';
import { makeReview } from './review.mjs';
import { makeInbox } from './inbox.mjs';
import { checkPin, version as versionOf } from './pins.mjs';
import { makeEdits } from './edits.mjs';
import { makeTerminals } from './terminals.mjs';
import { makeLaunch } from './launch.mjs';
import { makeNotes } from './notes.mjs';
import { makeSteps } from './steps.mjs';

const DIR = import.meta.dirname;
const STATIC = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/terminal.js': ['terminal.js', 'text/javascript; charset=utf-8'], '/vendor/xterm.mjs': ['vendor/xterm.mjs', 'text/javascript; charset=utf-8'], '/vendor/xterm.css': ['vendor/xterm.css', 'text/css; charset=utf-8'], '/decisions.mjs': ['decisions.mjs', 'text/javascript; charset=utf-8'], '/diagram.js': ['diagram.js', 'text/javascript; charset=utf-8'], '/steps.js': ['steps.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'] };
// The terminal display adds style sheets of its own, so it needs this run's key. Scripts can never be added.
const STYLE_KEY = crypto.randomBytes(18).toString('base64');
const HEADERS = {
  'content-security-policy': `default-src 'none'; script-src 'self'; style-src 'self' 'nonce-${STYLE_KEY}'; style-src-attr 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin', 'cache-control': 'no-store',
};
const BUILD = crypto.createHash('sha256').update(Object.values(STATIC).map(([f]) => fs.readFileSync(path.join(DIR, f))).join('')).digest('hex').slice(0, 12); // changes when the page's own files do
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

export function makeServer(cfg = loadConfig(), parts = {}) {
  const launch = makeLaunch(cfg, { opened: (...x) => terms.add(...x), ...parts.launch }), traces = makeTraces(cfg), agents = makeAgents(cfg), live = makeLive(), edits = makeEdits(cfg, { guides: () => guides, sources: () => sources }), sources = makeSources(cfg, edits, () => past.ties()), inventory = makeInventory(cfg, { edits }), drive = makeDrive(cfg, sources), digest = makeDigest(cfg), why = makeWhy(cfg, sources, digest.ask), past = makePast(cfg, sources), chief = makeChief(cfg, sources, drive, digest, edits, () => guides, traces, live, inventory, launch, past), terms = makeTerminals(cfg, parts.terminals), outside = makeOutside(cfg, { sources, drive, guides: () => guides, edits, launch, note: async (chat, a) => notes.add(steps.placeOf(chat, drive.view((await sources.state()).products).runs), a), reads: chief.reads }), notes = makeNotes(cfg), steps = makeSteps(cfg, { sources, drive, notes }), guides = makeGuides(cfg, sources, chief, edits, traces), inbox = makeInbox(cfg, { ask: (schema, text, rules) => digest.ask(schema, text, rules, cfg.chiefModel), sendTo: chief.sendTo }), review = makeReview(cfg, { sources, drive, ask: (schema, text, rules) => digest.ask(schema, text, rules, cfg.chiefModel) }), pageId = crypto.randomBytes(24).toString('hex');
  const atWork = async () => { const s = await sources.state(); try { return agents.view(s, drive.view(s.products).runs); } catch (e) { console.error(`Could not read what agents are doing: ${e.message}`); return { minute: 0, window: 180, chats: [], runs: [], talks: [], working: 0, failed: true }; } };
  const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const body = (req, most = 100_000) => new Promise((ok, no) => { let s = ''; req.setEncoding('utf8'); req.on('data', c => { s += c; if (s.length > most) { no(new Error('That is too long.')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s)); } catch { no(new Error('Unexpected request.')); } }); req.on('error', no); });
  const text = b => { if (typeof b.text !== 'string' || !b.text.trim()) throw new Error('Write something first.'); return b.text.trim(); };
  /** A lead builds steps for the owner. Returns null for any other command. */
  const byLead = async (key, { cmd, a, b }) => {
    if (cmd === 'launch') { const L = drive.leadOf(key); return L ? launch.ask(await product(L.p), `The ${L.name}`) : null; }
    const json = t => { try { return JSON.parse(t); } catch { throw new Error('That file is not valid JSON.'); } }, chatOf = (s, L) => s.chats.find(x => L.terminal && drive.terminalOf(x.pid) === L.terminal);
    const work = drive.workOf(key); if (work) { if (cmd !== 'note_choice') throw new Error('This key only notes choices: note_choice <file.json>.'); return notes.add('run:' + work, json(a)); }
    if (cmd === 'note_choice') { const L = drive.leadOf(key), c = L && chatOf(await sources.state(), L); if (L && !c) throw new Error('The app could not find your chat, so it cannot say whose choice this is.'); return L ? notes.add('chat:' + c.id, json(a)) : null; }
    if (!['ask', 'change', 'remove', 'answers', 'blocks'].includes(cmd)) return null; const L = drive.leadOf(key); if (!L) return null; const from = 'lead:' + L.id;
    if (cmd === 'blocks') return `ask takes a JSON file: {"title": "...", "why": "...", "steps": [step]}. change takes a step ID and a file with title, blocks, private or done. A step is:\n${JSON.stringify(STEP, null, 1)}`;
    if (cmd === 'remove') { guides.remove(from, a); return 'Removed.'; } if (cmd === 'answers') return JSON.stringify(guides.read(from, a), null, 1);
    const spec = json(cmd === 'ask' ? a : b);
    if (cmd === 'change') return `Changed "${guides.change(from, a, spec)}".`;
    const s = await sources.state(), c = chatOf(s, L); return JSON.stringify(guides.show(from, { p: L.p, chat: c?.id || '', name: c?.name || L.name, dir: s.products.find(p => p.id === L.p)?.dir }, spec));
  };
  const product = async id => { const p = (await sources.state()).products.find(x => x.id === id); if (!p) throw new Error('No such product.'); return p; };
  const POST = {
    '/api/launch': async b => launch.start(await product(b.p), b.seen, b.ask ? launch.asker(b.ask) || 'You' : 'You'),
    '/api/launch/drop': b => launch.drop(b.id),
    '/api/ask': async (b, port) => chief.ask(text(b), typeof b.about === 'string' ? b.about : '', port, typeof b.item === 'string' ? b.item : '', typeof b.t === 'string' ? b.t.slice(0, 320) : '', b.pin && typeof b.pin === 'object' ? await checkPin(sources, String(b.item), b.pin) : null),
    '/api/stop': b => chief.stop(String(b.t || '')),
    '/api/thread': b => chief.close(String(b.t || ''), b.done === true),
    '/api/act': b => chief.act(b.id, b.send === true, b.text, b.seen),
    '/api/set': b => drive.set(b.p, b),
    '/api/next': async b => { await drive.next(b.p, b.fromGitHub === true); },
    '/api/hold': b => b.on === true ? drive.hold(b.p, b.feature, b.why) : drive.lift(b.p, b.feature),
    '/api/tell': b => drive.tell(b.id, text(b)),
    '/api/key': b => drive.key(String(b.id), b.key, guides.owns),
    '/api/source': async b => { const f = await sources.source(b.p, b.f); if (!f) throw new Error('No such file.'); await new Promise((ok, no) => execFile('/usr/bin/open', [f], { timeout: 10_000 }, e => e ? no(new Error('No app on this Mac opens that file.')) : ok())); return path.basename(f); },
    '/api/publish': b => drive.publish(b.id),
    '/api/approve': b => drive.approve(b.id),
    '/api/lead': async b => drive.lead(b.p, { ...b, terminal: b.chat ? await chief.terminalOf(b.chat) : '' }),
    '/api/project': b => drive.addProject(b.p, b),
    '/api/project/end': b => drive.endProject(b.p),
    '/api/lead/ask': b => drive.ask(b.p, text(b)),
    '/api/again': b => drive.again(b.id),
    '/api/fix': b => drive.fix(b.p, b.n),
    '/api/drop': b => drive.drop(b.id),
    '/api/merge': b => drive.merge(b.p, b.n),
    '/api/edit': b => edits.call(b.tool, b.args),
    '/api/inbox/answer': b => inbox.answer(b),
    '/api/inbox/unsend': b => inbox.unsend(b),
    '/api/inbox/move': b => inbox.move(b),
    '/api/inbox/learn': b => inbox.learn(b),
    '/api/inbox/forget': b => inbox.forget(b),
    '/api/inbox/back': b => inbox.back(b),
    '/api/undo': b => edits.undo(b.id),
    '/api/step/value': b => guides.value(b.id, b.n, b.k, b.v),
    '/api/step/answer': b => guides.answer(b.id, b.n, b.values),
    '/api/step/ask': (b, port) => guides.ask(b.id, b.n, text(b), port, typeof b.t === 'string' ? b.t.slice(0, 40) : ''),
    '/api/step/send': b => guides.send(b.id, b.n, b.k, text(b)),
    '/api/step/run': async b => { const r = await guides.run(b.id, b.n, b.i); return terms.add(r.t, r.p, r.name); },
    '/api/term/open': async b => { const s = await sources.state(), p = s.products.find(x => x.id === b.p); return terms.open(p?.id || '', p?.dir || (Object.hasOwn(cfg.companies, b.p) ? path.join(cfg.root, b.p) : cfg.root), p?.name || cfg.companies[b.p] || 'All products'); },
    '/api/term/close': b => terms.close(b.t),
    '/api/term/type': b => terms.type(b.id, b.d),
    '/api/term/size': b => terms.size(b.id, b.rows, b.cols),
    '/api/term/chat': async b => chief.terminalOf(b.chat),
    '/api/steps/drop': b => guides.drop(b.id),
    '/api/steps/finish': b => guides.finish(b.id, text(b)),
    '/api/reply': b => chief.sendTo(b.chat, text(b), b.seenAt),
  };
  if (cfg.keepGoing !== false) { const sort = async () => { let n = 0; try { n = await digest.tick(await sources.state()); } catch (e) { console.error(e); } setTimeout(sort, n ? 1000 : 300_000).unref(); }; setTimeout(sort, 3000).unref(); }
  if (cfg.keepGoing !== false) setInterval(() => terms.tidy().catch(e => console.error(e)), 15_000).unref();
  setInterval(() => guides.deliver().catch(e => console.error(e)), 5000).unref();
  if (cfg.keepGoing !== false) setInterval(async () => guides.tick(await sources.state()).catch(e => console.error(e)), 5000).unref();
  if (cfg.keepGoing !== false) setInterval(async () => { try { const s = await sources.state(); await inbox.tick(s, guides.view(), drive.view(s.products).runs); } catch (e) { console.error(e); } }, 5000).unref();
  if (cfg.keepGoing !== false) setInterval(() => drive.watch().catch(e => console.error(e)), 5000).unref();
  if (cfg.keepGoing !== false) setInterval(() => review.tick().catch(e => console.error(e)), 60_000).unref();
  if (cfg.keepGoing !== false) setInterval(() => drive.tick().catch(e => console.error(e)), 60_000).unref();
  setInterval(() => launch.watch().catch(e => console.error(e)), 3000).unref();
  return http.createServer(async (req, res) => {
    const send = (status, type, data) => { res.writeHead(status, { ...HEADERS, 'content-type': type }); res.end(req.method === 'HEAD' ? undefined : data); };
    const port = req.socket.localPort, site = req.headers['sec-fetch-site'];
    // Private records: answer this computer's own page only
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return send(403, 'text/plain', 'This app only answers on this computer.');
    if (req.method === 'POST') {
      const at = req.url, origin = req.headers.origin, json = v => send(200, 'application/json; charset=utf-8', JSON.stringify(v));
      if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return send(415, 'text/plain', 'Unexpected request.');
      if (at === '/agent') { // a product's lead, with its own key
        if (origin) return send(401, 'text/plain', 'Not allowed.');
        try { const key = String(req.headers.authorization || '').replace(/^Bearer /, ''), m = await body(req), r = await byLead(key, m) ?? await drive.command(key, m); return r === null ? send(401, 'text/plain', 'That key does not open anything.') : send(200, 'text/plain; charset=utf-8', r); } catch (e) { return send(400, 'text/plain; charset=utf-8', e.message); }
      }
      if (at === '/mcp') {
        const key = String(req.headers.authorization || '').replace(/^Bearer /, ''), helper = guides.knows(key), open = !req.headers.authorization; // any agent on this computer; a web page always sends an origin
        if (origin || site && site !== 'none' || !helper && !open && !chief.knows(key)) return send(401, 'text/plain', 'Not allowed.');
        try { const m = await body(req), r = await (helper ? guides.mcp(key, m) : open ? speak(outside.tools(m.method === 'tools/call' ? await outside.caller(req.socket.program ||= await programAt(req.socket.remotePort, port)) : { id: '', name: '', chat: null }), m) : chief.mcp(key, m)); if (r) return json(r); res.writeHead(202, HEADERS); return res.end(); } catch (e) { return send(400, 'text/plain', e.message); }
      }
      if (origin !== `http://${req.headers.host}` || !same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
      if (!Object.hasOwn(POST, at)) return send(404, 'text/plain', 'No such action.');
      try { return json({ done: (await POST[at](await body(req, at === '/api/ask' ? 8_200_000 : undefined), port)) ?? true }); } catch (e) { return send(400, 'text/plain', e.message); }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'Not supported.');
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname !== '/' && site && site !== 'same-origin' && site !== 'none') return send(403, 'text/plain', 'That request came from another site.');
      if (Object.hasOwn(STATIC, url.pathname)) { const [f, type] = STATIC[url.pathname]; return send(200, type, fs.readFileSync(path.join(DIR, f))); }
      if (url.pathname === '/favicon.ico') { res.writeHead(204, HEADERS); return res.end(); }
      if (url.pathname === '/api/state') {
        // what a written decision says in full is read when it is opened, and what a terminal showed needs the page's token, like /term. The first request has none yet
        inbox.looked(); const { now, topics, decisions, outcomes, ...found } = await sources.state(), runs = drive.view(found.products), rest = { ...found, products: found.products.map(p => ({ ...p, choices: p.choices.map(({ text, added, ...c }) => c), pictures: p.pictures.map(x => ({ ...x, v: versionOf(path.join(p.dir, x.file)) })).filter(x => x.v) })), chats: found.chats.map(({ pid, todo, ...c }) => ({ ...c, terminal: drive.terminalOf(pid) })), ...JSON.parse(JSON.stringify({ topics: topics.map(({ threads, ...t }) => t), decisions: decisions.map(({ wanted, result, open, ...d }) => d) }, safe)), outcomes, digest: digest.view(), token: pageId, build: BUILD, chief: chief.view(found.products), guides: guides.view().map(g => ({ ...g, steps: g.steps.map(s => ({ ...s, links: s.links.map(l => ({ ...l, qr: forPhone(l) })) })) })), edits: edits.view(), access: outside.view(), terms: terms.view(), styleKey: STYLE_KEY, drive: runs, launch: launch.view(same(req.headers['x-ade-token'], pageId)), inbox: inbox.view(found, guides.view(), runs.runs), atWork: (await atWork()).working }, version = crypto.createHash('sha1').update(JSON.stringify(rest)).digest('hex');
        if (url.searchParams.get('v') === version) { res.writeHead(304, HEADERS); return res.end(); }
        return send(200, 'application/json; charset=utf-8', JSON.stringify({ now, version, ...rest }));
      }
      if (url.pathname === '/api/live') { const p = (await sources.state()).products.find(x => x.id === url.searchParams.get('p')); return p ? send(200, 'application/json; charset=utf-8', JSON.stringify(await live.look(p))) : send(404, 'text/plain', 'No such product.'); }
      if (url.pathname === '/api/launch') {
        if (!same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        const p = (await sources.state()).products.find(x => x.id === url.searchParams.get('p')); return p ? send(200, 'application/json; charset=utf-8', JSON.stringify(await launch.look(p, url.searchParams.has('fresh')))) : send(404, 'text/plain', 'No such product.');
      }
      if (url.pathname === '/api/inventory') { // accounts are private, so this needs the page's token like a terminal does
        if (!same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        const id = url.searchParams.get('p'), L = (await sources.state()).products.filter(p => !id || p.id === id);
        return id && !L.length ? send(404, 'text/plain', 'No such product.') : send(200, 'application/json; charset=utf-8', JSON.stringify(await Promise.all(L.map(async p => ({ p: p.id, ...await inventory.look(p) })))));
      }
      if (url.pathname === '/api/map') {
        const s = await sources.state(), runs = drive.view(s.products).runs, view = await atWork(), list = guides.view(), only = url.searchParams.get('p') || '', days = Math.min(30, Math.max(1, +url.searchParams.get('days') || 3)), of = item => productOf(item, s, list, runs);
        const threads = [...chief.threads().map(t => ({ ...t, id: 'c:' + t.t, by: 'Chief of staff', p: of(t.item) })), ...list.flatMap(g => g.steps.flatMap(x => [...new Set(x.asks.map(q => q.t || ''))].map(t => { const L = x.asks.filter(q => (q.t || '') === t); return { id: `s:${g.id}|${x.id}|${t}`, by: 'Step helper', p: g.p, item: 'chat:' + g.chat, about: x.title, title: L[0].q, memory: '', turns: L.map(q => ({ at: q.at, ask: q.q, busy: q.busy, trace: q.trace, changes: q.changes })) }; })))];
        return send(200, 'application/json; charset=utf-8', JSON.stringify(connect({ s, threads, talks: view.talks, runs: view.runs, know: digest.view(), trace: id => traces.read(id) }, only, days)));
      }
      if (url.pathname === '/api/timeline') { // what an agent did and was told is private, so this needs the page's token like a terminal does
        if (!same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        const x = await steps.look(String(url.searchParams.get('item'))); return x ? send(200, 'application/json; charset=utf-8', JSON.stringify(x, safe)) : send(404, 'text/plain', 'Not listed.');
      }
      if (url.pathname === '/api/agents') return send(200, 'application/json; charset=utf-8', JSON.stringify(await atWork()));
      if (url.pathname === '/api/choice') { const c = (await sources.state()).products.find(x => x.id === url.searchParams.get('p'))?.choices[+url.searchParams.get('i')]; return c ? send(200, 'application/json; charset=utf-8', JSON.stringify({ title: c.title, text: c.text })) : send(404, 'text/plain', 'No such decision.'); }
      if (url.pathname === '/api/words') { // written decisions with all these words anywhere in them
        const w = String(url.searchParams.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean); return send(200, 'application/json; charset=utf-8', JSON.stringify((await sources.state()).products.flatMap(p => p.choices.flatMap((c, i) => { const t = `${c.title}\n${c.text}`.toLowerCase(); return w.every(x => t.includes(x)) ? [`choice:${p.id}|${i}`] : []; }))));
      }
      if (url.pathname === '/api/past') { const s = await sources.state(); return send(200, 'application/json; charset=utf-8', JSON.stringify({ topics: s.topics, decisions: s.decisions }, safe)); }
      if (['/api/record', '/api/exchange'].includes(url.pathname)) { // what was really said is private, so this needs the page's token like a terminal does
        if (!same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        const q = k => url.searchParams.get(k) || '', r = await (url.pathname === '/api/record' ? past.about(q('id')) : past.exchange(q('chat'), q('at')));
        return r ? send(200, 'application/json; charset=utf-8', JSON.stringify(r)) : send(404, 'text/plain', 'Not listed.');
      }
      if (url.pathname === '/term') { // everything a terminal shows, so it needs this page's token like an action does
        if (!same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        return terms.show(res, HEADERS, String(url.searchParams.get('t')), url.searchParams.get('rows'), url.searchParams.get('cols'));
      }
      if (url.pathname === '/screen') { // the same, for an agent's terminal
        if (!same(req.headers['x-ade-token'], pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        return send(200, 'text/plain; charset=utf-8', await drive.screen(String(url.searchParams.get('id') || ''), guides.owns));
      }
      if (url.pathname === '/api/why') { const w = await why.look(url.searchParams.get('p'), url.searchParams.get('f')); return w ? send(200, 'application/json; charset=utf-8', JSON.stringify(w)) : send(404, 'text/plain', 'No such diagram.'); }
      if (url.pathname === '/drawing') {
        const d = await sources.drawing(url.searchParams.get('p'), url.searchParams.get('f'));
        return d ? send(200, 'application/json; charset=utf-8', JSON.stringify(d)) : send(404, 'text/plain', 'No such diagram.');
      }
      if (url.pathname === '/api/trace') { const t = traces.read(url.searchParams.get('id')); return t ? send(200, 'application/json; charset=utf-8', JSON.stringify(t)) : send(404, 'text/plain', 'No record was kept.'); }
      if (url.pathname === '/api/talk') {
        const L = await sources.talk(url.searchParams.get('chat'));
        return L ? send(200, 'application/json; charset=utf-8', JSON.stringify(L)) : send(404, 'text/plain', 'No such chat.');
      }
      if (url.pathname === '/file') {
        const f = await sources.file(url.searchParams.get('chat'), url.searchParams.get('f'));
        return f ? send(200, TYPES[path.extname(f).toLowerCase()] || 'text/plain; charset=utf-8', fs.readFileSync(f)) : send(404, 'text/plain', 'No such file.');
      }
      if (url.pathname === '/step-file') {
        const f = guides.file(url.searchParams.get('f'));
        return f && fs.existsSync(f) ? send(200, TYPES[path.extname(f)] || 'text/plain; charset=utf-8', fs.readFileSync(f)) : send(404, 'text/plain', 'No such file.');
      }
      if (url.pathname === '/pin') { const f = chief.closeup(url.searchParams.get('t')); return f && fs.existsSync(f) ? send(200, 'image/jpeg', fs.readFileSync(f)) : send(404, 'text/plain', 'No such close-up.'); }
      if (url.pathname === '/qr') {
        const q = await guides.qr(url.searchParams.get('g'), url.searchParams.get('s'), +url.searchParams.get('n'), url.searchParams.has('b'));
        return q ? send(200, 'image/png', q) : send(404, 'text/plain', 'No such link.');
      }
      if (url.pathname === '/past-picture') { // as private as the record it came from. An image cannot send a header, so the page's token is in its address
        if (!same(url.searchParams.get('t'), pageId)) return send(403, 'text/plain', 'This page is from before the app restarted. Reload it.');
        const x = await past.picture(url.searchParams.get('id'), +url.searchParams.get('n')); return x ? send(200, x.type, x.data) : send(404, 'text/plain', 'No such picture.');
      }
      if (url.pathname === '/picture') {
        const f = await sources.picture(url.searchParams.get('p'), url.searchParams.get('f'));
        return f ? send(200, TYPES[path.extname(f).toLowerCase()], fs.readFileSync(f)) : send(404, 'text/plain', 'No such picture.');
      }
      send(404, 'text/plain', 'No such page.');
    } catch (e) { console.error(e); send(500, 'text/plain', 'Something broke. The reason is in the log.'); }
  });
}

if (process.argv[1] === import.meta.filename) {
  const port = +process.env.PORT || 4750;
  makeServer().listen(port, '127.0.0.1', () => console.log(`ADE is at http://127.0.0.1:${port}`));
}
