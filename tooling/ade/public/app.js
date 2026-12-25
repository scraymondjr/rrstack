const $ = id => document.getElementById(id);
// Builds elements. Text always goes in as text; only `html` (already escaped by the server) is parsed.
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false));
  return e;
}
let S = null;          // latest state from the app
let thread = null;     // open conversation id, or null for a fresh one
let shownKeys = {};    // so a refresh never disturbs something he is typing in
let timer = null;

async function call(url, data, again = true) {
  let r;
  try {
    r = await fetch(url, data ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-workbench-token': S?.token || '' }, body: JSON.stringify(data) } : {});
  } catch { throw new Error("The app isn't answering. It may have been stopped."); }
  const j = await r.json().catch(() => ({ error: 'The app sent back something unreadable.' }));
  if (r.ok) return j;
  // The app restarted since this page loaded: pick up the new key and try once more.
  if (j.code === 'token' && again) { S.token = (await call('/api/state')).token; return call(url, data, false); }
  throw Object.assign(new Error(j.error), { code: j.code });
}
let toastTimer;
function toast(msg) { $('toast').textContent = msg; $('toast').className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').className = ''), 6000); }
async function act(btn, fn) {
  if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message); if (['changed', 'not-open', 'closed'].includes(e.code)) refresh(); } finally { if (btn) btn.disabled = false; }
}
function put(id, key, build) {
  const k = JSON.stringify(key);
  if (shownKeys[id] === k) return;
  shownKeys[id] = k; $(id).replaceChildren(...[build()].flat(9).filter(Boolean));
}
// "Dec 22, 2026, 11:26 AM PST" -> "Dec 22, 11:26 AM"; the full stamp stays in the log and on hover.
const when = t => h('time', { title: t }, t.replace(`, ${new Date().getFullYear()},`, ',').replace(/ UTC$/, ''));
// Keep words like "on-call" on one line without altering the text.
const whole = t => t.split(/([A-Za-z]+-[A-Za-z]+)/).map((x, i) => i % 2 ? h('span', { class: 'whole' }, x) : x);
const short = n => n === 'checklist.json' ? 'the checklist' : n.includes('CURRENT.md') ? 'the current plan' : n.startsWith('product-model') ? `product model, ${n.split('/').pop()}` : n.split('/').pop();
const fileButton = (file, section, label) => h('button', { type: 'button', class: 'filelink', 'data-file': file, 'data-section': section, title: file }, label || short(file));

/* ---------- main screen ---------- */
function draw() {
  if (S.broken) {
    put('top', ['broken'], () => h('h1', {}, 'Example Desk'));
    put('path', ['broken'], () => []);
    put('need', S.broken, () => h('div', { class: 'broken' }, h('h2', {}, "The checklist can't be read"), h('p', {}, S.broken), h('p', { class: 'quiet' }, 'Fix the file and this page will catch up. Nothing else is lost.')));
    put('also', 0, () => []); put('recent', 0, () => []);
    return;
  }
  document.title = S.project;
  const cur = S.boxes.find(b => b.id === S.currentId);
  const passed = S.boxes.filter(b => b.state === 'passed').length;
  const count = passed === 0 ? 'Nothing has passed yet.' : passed === 9 ? '' : `${passed} of 9 passed.`;
  const line = !cur ? 'All nine boxes have passed.' : cur.state === 'waiting on you' ? `Box ${cur.id} of 9 is waiting on you.` : `Box ${cur.id} of 9 is open.`;
  put('top', [S.project, S.practice, line, count, S.notes], () => [
    h('p', { class: 'project' }, S.project, S.practice && h('span', { class: 'practice' }, 'Practice copy')),
    h('h1', {}, line, ' ', h('span', {}, count)),
    S.notes.map(n => h('p', { class: 'note' }, n)),
  ]);
  put('path', S.boxes.map(b => [b.name, b.state, b.id === S.currentId]), () => h('ol', {}, S.boxes.map(b =>
    h('li', { class: `box ${b.state.replaceAll(' ', '-')}${b.id === S.currentId ? ' current' : ''}` },
      h('button', { type: 'button', 'aria-current': b.id === S.currentId ? 'step' : null, on: { click: () => openBox(b.id) } },
        h('span', { class: 'mark', 'aria-hidden': 'true' }), h('span', { class: 'name' }, h('span', { class: 'num' }, `${b.id} `), b.name), h('span', { class: 'state' }, b.state))))));
  put('need', [cur?.ask, cur?.state, cur?.last, cur?.name], () => need(cur));
  put('also', S.items, () => S.items.map(also));
  put('recent', S.recent, recent);
}

function need(b) {
  if (!b) return h('h2', {}, 'Nothing needs you.');
  const asked = b.last?.kind === 'change asked' && b.last.same;
  if (!b.ask || b.ask.missing || (b.state !== 'waiting on you' && !asked)) return [
    h('p', { class: 'kicker' }, `Box ${b.id}, ${b.name}`), h('h2', {}, 'Nothing needs you right now.'),
    h('p', {}, b.ask?.missing || 'This box is still being worked on. It will show up here when there is something to approve.'),
    h('p', { class: 'quiet' }, 'It passes when: ', b.test)];
  const out = [
    h('p', { class: 'kicker' }, h('b', {}, asked ? 'You asked for a change' : b.last && !b.last.same ? 'New wording for you to read' : 'What needs you'), ` · Box ${b.id}, ${b.name}`),
    h('h2', { class: 'question' }, b.ask.question),
  ];
  if (b.ask.shownHtml) out.push(h('div', { class: 'example prose', html: b.ask.shownHtml })); else out.push(h('blockquote', { class: 'promise' }, whole(b.ask.text)));
  if (asked) out.push(h('p', { class: 'yournote' }, `“${b.last.note}”`, ' ', h('span', { class: 'quiet' }, when(b.last.atLocal))));
  out.push(chooser(b.target, b.ask.fingerprint, `Box ${b.id}`, asked && b.last.note));
  return out;
}

/** Approve / Change it. If a change was already asked for, offer to have it drafted. */
function chooser(target, fingerprint, name, askedNote) {
  const row = h('div', { class: 'choices' }), slot = h('div');
  const decide = (btn, action, note) => act(btn, async () => { S = await call('/api/decide', { target, fingerprint, action, note }); draw(); toast(action === 'approve' ? `${name} approved.` : 'Your note is saved.'); });
  const yes = h('button', { type: 'button', class: askedNote ? 'plain' : 'main', on: { click: e => decide(e.currentTarget, 'approve') } }, askedNote ? 'Approve it as it is' : 'Approve');
  const change = h('button', { type: 'button', class: 'plain', on: { click: () => {
    const box = h('textarea', { rows: 3, maxlength: 4000, placeholder: 'What should change?', 'aria-label': 'What should change?' });
    slot.replaceChildren(h('form', { class: 'change', on: { submit: e => { e.preventDefault(); decide(e.submitter, 'change', box.value); } } }, box,
      h('div', { class: 'choices' }, h('button', { class: 'main' }, 'Save my note'), h('button', { type: 'button', class: 'plain', on: { click: () => { slot.replaceChildren(); row.hidden = false; } } }, 'Never mind'))));
    row.hidden = true; box.focus();
  } } }, askedNote ? 'Change my note' : 'Change it');
  if (askedNote) row.append(h('button', { type: 'button', class: 'main', on: { click: e => act(e.currentTarget, () => ask(`Draft the change I asked for on ${name}: ${askedNote}`)) } }, 'Draft this change'));
  row.append(yes, change);
  return [row, slot];
}

function also(i) {
  const asked = i.last?.kind === 'change asked' && i.last.same;
  return h('details', {}, h('summary', {}, h('span', {}, i.title), h('span', { class: 'quiet' }, asked ? 'You asked for a change' : i.when || 'Not urgent')),
    h('div', { class: 'inside' }, h('p', {}, i.text), i.why && h('p', { class: 'quiet' }, i.why), asked && h('p', { class: 'yournote' }, `“${i.last.note}”`),
      i.source && h('p', {}, fileButton(i.source.file, i.source.section, 'Read it in the plan')), chooser(i.target, i.fingerprint, i.title, asked && i.last.note)));
}

function recent() {
  const what = r => r.kind === 'approved' ? ['You approved ', h('b', {}, r.title)] : r.kind === 'change asked' ? ['You asked for a change to ', h('b', {}, r.title), `: “${r.note}”`] : ['Changed ', r.files.map((f, i) => [i ? ', ' : '', fileButton(f)]), `: ${r.title}`];
  return [h('h2', {}, 'Recent'), S.recent.length ? h('ul', {}, S.recent.map(r => h('li', { class: r.undone ? 'undone' : null },
    h('span', { class: 'what' }, what(r), r.undone && ' (undone)'), h('span', { class: 'quiet when' }, when(r.atLocal)),
    r.canUndo && h('button', { type: 'button', class: 'textlink', on: { click: e => act(e.currentTarget, async () => { S = await call('/api/undo', { id: r.id }); draw(); toast('Undone.'); }) } }, 'Undo'))))
    : h('p', { class: 'quiet' }, 'No decisions or changes yet.')];
}

/* ---------- box and file sheet ---------- */
const sheet = $('sheet');
let back = null;
function showSheet(title, body, goBack) {
  back = goBack || null;
  sheet.replaceChildren(h('div', { class: 'bar' }, goBack && h('button', { type: 'button', class: 'plain', on: { click: goBack } }, 'Back'), h('button', { type: 'button', class: 'plain close', on: { click: () => sheet.close() } }, 'Close')),
    h('div', { class: 'page' }, title && h('h2', { id: 'sheet-title' }, title), body));
  if (!sheet.open) sheet.showModal();
  sheet.querySelector('.page').scrollTop = 0;
}
function openBox(id) {
  const b = S.boxes.find(x => x.id === id);
  if (!b) return;
  showSheet(b.name, [
    h('p', { class: `kicker box ${b.state.replaceAll(' ', '-')}` }, h('span', { class: 'mark', 'aria-hidden': 'true' }), `Box ${b.id} of 9 · ${b.state}`, b.state === 'passed' && b.last && [', ', when(b.last.atLocal)]),
    h('h3', {}, 'It passes when'), h('p', { class: 'test' }, b.test),
    h('h3', {}, 'What exists'), h('p', {}, b.exists),
    b.ask && !b.ask.show && [h('h3', {}, 'The wording'), h('blockquote', {}, b.ask.text)],
    b.last && !b.last.same && h('p', { class: 'note' }, `You ${b.last.kind === 'approved' ? 'approved' : 'asked for a change to'} earlier wording on ${b.last.atLocal}. It has changed since.`),
    b.sources.length > 0 && [h('h3', {}, 'Read more'), h('ul', { class: 'sources' }, b.sources.map(s => h('li', {}, fileButton(s.file, s.section), s.section && h('span', { class: 'quiet' }, s.section))))],
  ]);
}
async function openFile(name, section, from) {
  await act(null, async () => {
    const f = await call('/api/file?path=' + encodeURIComponent(name));
    const body = h('div'); let raw = !f.html;
    const flip = h('button', { type: 'button', class: 'textlink', on: { click: () => { raw = !raw; fill(); } } });
    const fill = () => { flip.textContent = raw ? 'Show it formatted' : 'Show the raw text'; body.replaceChildren(raw ? h('pre', { class: 'raw' }, f.text) : h('div', { class: 'prose', html: f.html })); };
    fill();
    showSheet(null, [h('p', { class: 'quiet filename', id: 'sheet-title' }, f.name, f.html && [' · ', flip]), body], from);
    if (section) [...body.querySelectorAll('[data-heading]')].find(e => e.dataset.heading === section)?.scrollIntoView();
  });
}
document.addEventListener('click', e => {
  const f = e.target.closest?.('.filelink'); if (!f) return;
  const inSheet = sheet.contains(f), kids = [...sheet.childNodes], old = back;
  openFile(f.dataset.file, f.dataset.section, inSheet ? () => { sheet.replaceChildren(...kids); back = old; } : null);
});
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

/* ---------- ask or direct ---------- */
function change(d) {
  // Leading spaces are only file indentation; drop them from one-line changes.
  const trim = bits => bits.some(x => x.t.includes('\n')) ? bits : bits.map((x, i) => i ? x : { ...x, t: x.t.trimStart() });
  const side = (label, bits, tag) => h('div', { class: label.toLowerCase() }, h('span', { class: 'label' }, label), bits.length ? h('p', {}, bits.map(x => x.mark ? h(tag, {}, x.t) : x.t)) : h('p', { class: 'quiet' }, label === 'Before' ? 'Nothing here' : 'Removed'));
  return h('div', { class: 'draft' },
    d.files.map(f => h('div', {}, h('p', { class: 'draftfile' }, fileButton(f.file), h('span', { class: 'quiet' }, f.file)), f.changes.map(c => h('div', { class: 'pair' }, side('Before', trim(c.before), 'del'), side('After', trim(c.after), 'ins'))))),
    d.status === 'open'
      ? h('div', { class: 'choices' },
        h('button', { type: 'button', class: 'main', on: { click: e => act(e.currentTarget, async () => { try { S = await call('/api/apply', { id: d.id }); draw(); toast('Applied.'); } finally { await loadThread(); } }) } }, 'Apply'),
        h('button', { type: 'button', class: 'plain', on: { click: e => act(e.currentTarget, async () => { S = await call('/api/discard', { id: d.id }); await loadThread(); toast('Discarded. No files were touched.'); }) } }, 'Discard'),
        h('span', { class: 'quiet' }, 'Nothing is saved until you click Apply.'))
      : h('p', { class: 'outcome' }, { applied: 'Applied', discarded: 'Discarded. No files were touched', replaced: 'Replaced by a newer draft. No files were touched', 'out of date': 'Out of date: a file changed first, so nothing was written' }[d.status], d.closed && [', ', when(d.closed)], '.'));
}
/* ---------- things Claude can show ---------- */
// The server has already checked every block. Here its words only ever go in as text, never as HTML.
const goWith = label => `Go with: ${label}`;
/** What he picked, read back from the conversation, so it looks the same after a reload. */
function pickedFrom(b, i, all) {
  let label = null;
  for (const m of all.slice(i + 1)) {
    if (m.blocks?.some(x => x.type === 'picker')) break;
    if (m.from === 'you') label = b.options.find(o => m.text === goWith(o.label))?.label ?? label;
  }
  return label;
}
const blockTitle = b => h('p', { class: 'blocktitle' }, b.title);
const SHOW = {
  text: b => h('div', { class: 'block prose' }, b.lines.map(l => h('p', {}, l))),
  picker(b, i, all, working) {
    const picked = pickedFrom(b, i, all);
    return h('div', { class: 'block picker' }, blockTitle(b), h('ul', {}, b.options.map(o => h('li', {},
      h('button', { type: 'button', class: o.label === picked ? 'option picked' : 'option', disabled: working || o.label === picked, on: { click: e => act(e.currentTarget, () => ask(goWith(o.label))) } },
        h('span', { class: 'optionlabel' }, o.label), (o.label === picked || o.recommended) && h('span', { class: 'tag' }, o.label === picked ? 'Your pick' : 'Recommended'), o.note && h('span', { class: 'optionnote' }, o.note))))),
    !picked && h('p', { class: 'quiet' }, 'Clicking one sends it as your reply. No files change.'));
  },
  table: b => h('div', { class: 'block compare' }, h('table', {}, h('caption', { class: 'blocktitle' }, b.title),
    h('thead', {}, h('tr', {}, b.columns.map(c => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, b.rows.map(r => h('tr', { class: r.recommended ? 'best' : null }, r.cells.map((c, k) => k
      ? h('td', {}, h('span', { class: 'col' }, b.columns[k]), h('span', {}, c || '–'))
      : h('th', { scope: 'row' }, c || '–', r.recommended && h('span', { class: 'tag' }, 'Recommended')))))))),
  flow: b => h('div', { class: 'block flow' }, blockTitle(b), h('ol', {}, b.steps.map(s => h('li', {},
    h('p', { class: 'who' }, s.who), h('p', { class: 'does' }, s.action), s.outcome && h('p', { class: 'then' }, s.outcome),
    s.branches && h('ul', {}, s.branches.map(x => h('li', {}, h('span', { class: 'if' }, x.if), h('span', { class: 'then' }, x.then)))))))),
  preview: b => h('div', { class: 'block preview' }, blockTitle(b), LOOK[b.look](b.items),
    h('p', { class: 'quiet' }, b.look === 'steps' ? 'Only a preview.' : b.look === 'checklist' ? 'Only a preview. Ticks here aren\'t kept.' : 'Only a preview. Nothing here is real or saved.')),
};
let tabSets = 0;
const LOOK = {
  screens(items) {
    const n = ++tabSets, panel = h('div', { class: 'screen', role: 'tabpanel', id: `screen-${n}`, tabindex: 0 });
    const tabs = items.map((x, k) => h('button', { type: 'button', role: 'tab', id: `tab-${n}-${k}`, 'aria-controls': panel.id, on: { click: () => go(k) } }, x.label));
    const go = (k, focus) => {
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === k); t.tabIndex = j === k ? 0 : -1; });
      panel.setAttribute('aria-labelledby', tabs[k].id);
      const x = items[k], last = k === items.length - 1;
      panel.replaceChildren(...x.lines.map(l => h('p', {}, l)), ...(x.button ? [h('button', { type: 'button', class: 'plain', on: { click: () => last ? end() : go(k + 1, true) } }, x.button)] : []));
      if (focus) tabs[k].focus({ preventScroll: true });
    };
    const end = () => { panel.replaceChildren(h('p', { class: 'quiet' }, 'That\'s the end of the preview.'), h('button', { type: 'button', class: 'textlink', on: { click: () => go(0, true) } }, 'Start again')); panel.focus({ preventScroll: true }); };
    const move = { ArrowRight: 1, ArrowLeft: -1 };
    const row = h('div', { class: 'tabs', role: 'tablist', on: { keydown: e => { if (move[e.key]) { e.preventDefault(); go((tabs.indexOf(e.target) + move[e.key] + tabs.length) % tabs.length, true); } } } }, tabs);
    go(0);
    return [row, panel];
  },
  steps: items => h('div', { class: 'opens' }, items.map((x, k) => h('details', { open: k === 0 }, h('summary', {}, h('span', { class: 'at' }, k + 1), h('span', {}, x.label)), x.lines.map(l => h('p', {}, l))))),
  checklist: items => h('ul', { class: 'checks' }, items.map(x => h('li', {}, h('label', {}, h('input', { type: 'checkbox' }), h('span', {}, h('span', { class: 'checklabel' }, x.label), x.lines.map(l => h('span', { class: 'quiet' }, l))))))),
};
const showBlock = (b, i, all, working) => Object.hasOwn(SHOW, b.type) ? SHOW[b.type](b, i, all, working) : null;

function message(m, i, all, working) {
  if (m.from === 'you') return h('p', { class: 'mine' }, m.text);
  if (m.kind === 'problem') {
    const q = all.slice(0, i).findLast(x => x.from === 'you');
    return h('div', { class: 'problem' }, h('p', {}, m.text), i === all.length - 1 && q && h('button', { type: 'button', class: 'plain', on: { click: e => act(e.currentTarget, () => ask(q.text)) } }, 'Ask again'));
  }
  return h('div', { class: 'reply' },
    m.inFiles === false && h('p', { class: 'notinfiles' }, "The project files don't answer this."),
    h('div', { class: 'prose', html: m.html }),
    m.blocks?.map(b => showBlock(b, i, all, working)),
    m.dropped && h('p', { class: 'quiet' }, 'Part of this answer couldn\'t be shown.'),
    m.draft && (m.draft.files ? change(m.draft) : null),
    m.kind === 'answer' && h('p', { class: 'from quiet' }, m.files?.length ? ['From ', m.files.map((f, k) => [k ? ', ' : '', fileButton(f)])] : m.inFiles !== false && 'No file was named for this answer, so check it before relying on it.'));
}
let lastTalk = '';
let follow = false; // after sending, bring the exchange into view until its reply arrives
async function loadThread() {
  clearTimeout(timer);
  const id = thread;
  let t = { messages: [], working: null };
  if (id) try { t = await call('/api/thread?id=' + id); } catch (e) { if (e.code === 'missing' || e.code === 'refused') thread = null; else toast(e.message); return; }
  if (id !== thread) return;
  const key = JSON.stringify([id, t.messages, !!t.working]);
  if (key !== lastTalk) {
    lastTalk = key;
    // Show the latest exchange; tuck anything older away.
    const from = Math.max(0, t.messages.findLastIndex(m => m.from === 'you'));
    const all = t.messages.map((m, i) => message(m, i, t.messages, !!t.working));
    const wasOpen = $('talk').querySelector('details.older')?.open;
    $('talk').replaceChildren(...[from > 0 && h('details', { class: 'older', open: wasOpen }, h('summary', {}, `Earlier in this conversation (${t.messages.slice(0, from).filter(m => m.from === 'you').length})`), all.slice(0, from)), ...all.slice(from),
      t.working && h('p', { class: 'working' }, h('span', { id: 'step' }), h('button', { type: 'button', class: 'textlink', on: { click: e => act(e.currentTarget, () => call('/api/stop', {})) } }, 'Stop'))].filter(Boolean));
  }
  if (follow && id) {
    const mine = [...$('talk').children].findLast(e => e.matches('.mine'));
    if (mine && (mine.getBoundingClientRect().top < 0 || $('askform').getBoundingClientRect().bottom > innerHeight)) window.scrollTo({ top: scrollY + mine.getBoundingClientRect().top - 20 });
    if (!t.working) follow = false;
  }
  if (t.working) { $('step').textContent = `${t.working.step}… ${t.working.seconds}s`; timer = setTimeout(loadThread, 1000); }
  $('send').disabled = !!t.working;
  $('q').placeholder = thread ? 'Ask a follow-up' : 'Ask, or say what to change';
  under();
}
function under() {
  const others = S.threads.filter(t => t.id !== thread);
  put('under', [thread, others], () => [
    !thread && !others.length && h('p', { class: 'quiet' }, 'Try ', ["What's waiting on me, and what comes after it?", 'What would box 4 need from me?'].map((q, i) => [i ? ' or ' : '', h('button', { type: 'button', class: 'textlink', on: { click: () => { $('q').value = q; grow(); $('q').focus(); } } }, q)])),
    thread && h('button', { type: 'button', class: 'textlink', on: { click: () => { thread = null; loadThread(); $('q').focus(); } } }, 'Start a new conversation'),
    others.length > 0 && h('details', { class: 'others' }, h('summary', {}, 'Earlier conversations'), h('ul', {}, others.map(t => h('li', {}, h('button', { type: 'button', class: 'textlink', on: { click: () => { thread = t.id; loadThread(); } } }, t.title), h('span', { class: 'quiet' }, when(t.atLocal)))))),
  ]);
}
async function ask(text) {
  follow = true;
  const r = await call('/api/ask', { text, thread });
  thread = r.id; S = await call('/api/state'); draw(); await loadThread();
}
const grow = () => { const q = $('q'); q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight + 2, 220) + 'px'; };
$('q').addEventListener('input', grow);
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!$('send').disabled) $('askform').requestSubmit(); } });
$('askform').addEventListener('submit', e => { e.preventDefault(); const text = $('q').value; act($('send'), async () => { await ask(text); $('q').value = ''; grow(); }).then(() => { if (timer) loadThread(); }); });

async function refresh() { try { S = await call('/api/state'); draw(); under(); } catch (e) { toast(e.message); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('focus', refresh);
setInterval(() => { if (!document.hidden) refresh(); }, 20000);

await refresh();
if (S) {
  thread = S.latestThread; await loadThread();
  const m = location.hash.match(/^#box-(\d)$/); if (m) openBox(Number(m[1]));
}
