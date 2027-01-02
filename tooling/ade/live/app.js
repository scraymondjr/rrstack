import { Diagram } from './diagram.js';
import { byNeed, forCase, groupsOf, listOf, stillHolds, yours } from './decisions.mjs';
import { makePanel } from './terminal.js';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SECTIONS = [['needs', 'Needs you'], ['agents', 'Agents'], ['today', 'Chat', 'Overview'], ['direction', 'Direction'], ['decisions', 'Decisions'], ['work', 'Work'], ['product', 'Product'], ['system', 'System'], ['knowledge', 'Knowledge'], ['history', 'History'], ['inventory', 'Inventory']];
const HOME = ['needs', 'agents', 'today', 'decisions', 'work', 'knowledge', 'inventory'], tabsFor = p => p ? SECTIONS.slice(2, -1) : SECTIONS.filter(s => HOME.includes(s[0])); // the chief of staff looks across products, so it has only the pages that make sense across all of them
let D = null, V = { sec: 'today', p: '', item: '', f: '', big: false, th: '' }, more = 1, openMs = {}, version = '';

// ---------- the address holds the whole view: #section/product/kind:id?filter&with=the thread beside it
const secIn = (sec, p) => !SECTIONS.some(s => s[0] === sec) ? 'today' : sec === 'inventory' && p ? 'system' : ['needs', 'agents'].includes(sec) ? p ? 'today' : sec : p || HOME.includes(sec) ? sec : 'work';
const WITH = /(?:^|&)with=([^&]*)$/, bareUrl = u => u.replace(/[?&]with=[^&]*$/, '');
const readUrl = () => {
  const [a, q = ''] = location.hash.slice(1).split('?'), th = q.match(WITH)?.[1] || '', f = q.replace(WITH, ''), [sec, of, ...i] = a.split('/').map(decodeURIComponent);
  const big = /(^|&)big$/.test(f), p = of && of !== 'all' ? of : '';
  V = { sec: secIn(sec, p), p, item: i.join('/'), f: f.replace(/&?big$/, ''), big: !!i.length && (big || i.join('/') !== 'chief:'), th: plainUrl(th) };
};
const urlOf = v => '#' + [secIn(v.sec, v.p), v.p || 'all', ...(v.item ? [v.item] : [])].map(encodeURIComponent).join('/').replace(/%3A/g, ':') + [v.f, v.big && v.item === 'chief:' && 'big', v.th && 'with=' + encodeURIComponent(v.th)].filter(Boolean).map((x, n) => (n ? '&' : '?') + x).join('');
/** A thread beside the page is a step of its own, so Back closes it first. state.beside counts the steps since the thing was opened. */
const go = (change, state = null, swap = false) => { const v = { ...V, th: '', ...change }, u = urlOf(v), own = bareUrl(u); if (u === location.hash) return draw(); if (v.th && own !== urlOf({ ...V, th: '' })) { history.pushState(state, '', own); state = { ...state, beside: 1 }; } history[swap ? 'replaceState' : 'pushState'](state, '', u); move(); };

// ---------- what you click becomes the page. It grows out of its row, and each place you came from folds into an edge above it.
// history.state keeps the way back: trail (the items under this one), list (its neighbours), from (the list's name), prev (the address it was opened from)
const way = () => ({ trail: [], list: [], from: '', prev: '', ...history.state });
const spot = {}; // how far each item was scrolled
const isFocus = () => !!V.item && V.item !== 'chief:';
const titleNow = () => ($('#side h1')?.textContent || $('#side header span')?.textContent || 'Item').trim();
function openItem(item, b, th = '') {
  if (item.startsWith('thread:')) { const id = item.slice(7), of = threadAt(id)?.item; if (of && still(of)) return openBeside(id, of, b); }
  if (item.startsWith('view:')) { const [p, r] = [item.slice(5, item.indexOf('|')), item.slice(item.indexOf('|') + 1)], n = r.indexOf('|'); return go({ p, sec: r.slice(0, n), f: r.slice(n + 1), item: '', th }); } // a page, not a thing on one
  if (item === V.item && !th) return draw(); if (item === 'chief:') return go({ item, big: false });
  if ([item, V.item].every(x => x.startsWith('map:'))) { const at = $('#side').scrollTop; go({ item, big: true }, history.state, true); if (!mapAt(item.slice(4)).node) $('#side').scrollTop = at; return; }
  const swaps = !th && ['thread:', 'past:'].some(k => [item, V.item].every(x => x.startsWith(k))); // threads sit side by side, not on top of each other
  if (swaps) return V.th && way().beside ? afterClose(() => openItem(item, b)) : go({ item, big: true }, history.state, true);
  const w = way(), at = th ? -1 : w.trail.findIndex(x => x.item === item); if (at >= 0) return backTo(at);
  const box = b?.closest('.panel, #inside, #body'), kind = item.split(':')[0], like = /^(choice|decision)$/.test(kind) ? ['choice:', 'decision:'] : [kind + ':'], list = b && kind !== 'thread' && !b.closest('#trail') ? [...new Set([...(box?.querySelectorAll('[data-item]') || [])].map(x => x.dataset.item).filter(x => like.some(k => x.startsWith(k))))].slice(0, 200) : [];
  go({ item, big: true, th }, { trail: V.item ? [...w.trail, { item: V.item, title: V.item === 'chief:' ? 'Chief of staff' : titleNow() }] : [], list, from: box?.matches('.panel') ? box.querySelector('h2')?.firstChild?.textContent.trim() || '' : '', prev: location.hash, up: V.item ? w : null });
}
/** Whether a thing a thread is about can still be opened. */
const still = item => { const n = item.indexOf(':'), k = item.slice(0, n), id = item.slice(n + 1), [p, sec] = id.split('|'); if (k === 'view') return SECTIONS.some(s => s[0] === sec) && (!p || !!pn(p)); const it = !/^(chief|map|thread)$/.test(k) && ITEM[k]?.(id); return !!it && !/^<h1>(This|These) [^<]*(gone|closed|removed|no longer open)<\/h1>/.test(it[1]); };
/** What is open now, as the thing a question would be about. '' where a thread is about nothing. */
const openNow = () => V.item ? /^(chief|map|thread):/.test(V.item) ? '' : V.item : (V.sec === 'needs' && nowCard()?.item) || viewItem();
/** Open a thread beside its thing, which stays as it is when it is already on screen. */
function openBeside(id, of, b) {
  if (V.th === id) return focusTh(); const page = x => /^view:/.test(x) && !/\|(system|product)\|/.test(x) ? x.split('|', 2).join('|') : x;
  if (page(of) !== page(openNow()) && paneNow()?.dataset.pane !== of) return openItem(of, b, id); // another timeline or filter of the same page is the same page, another diagram is not
  go({ th: id }, V.th ? history.state : { ...history.state, beside: (history.state?.beside || 0) + 1 }, !!V.th);
}
let closing = false; // the browser goes back a moment later, and a second Esc must not go back twice
function closeTh() { if (closing) return; roomy = false; if (way().beside) { closing = true; history.back(); } else go({ th: '' }, history.state, true); }
/** Close the panel, then go on. Its own entry goes first, so Back is not left with one too many. */
function afterClose(then) { closeTh(); addEventListener('popstate', then, { once: true }); }
/** Put words in the box at the bottom, which the panel hides. */
function toAsk(text, say = '') { if (V.th) { if (way().beside) return afterClose(() => toAsk(text, say)); closeTh(); } const i = $('#ask textarea'); i.value = text; grow(); i.focus(); i.setSelectionRange(text.length, text.length); note = say; drawAsk(); }
/** Go back to an item in the trail, or with -1 to the page itself. */
function backTo(n) {
  const w = way(), item = n < 0 ? '' : w.trail[n].item, u = urlOf({ ...V, item, big: item !== 'chief:', th: '' });
  if (bareUrl(w.prev) === u) return history.go(-1 - (w.beside || 0));
  let s = w; for (let k = w.trail.length; k > n && s; k--) s = s.up; go({ item, big: item !== 'chief:' }, n < 0 ? null : { ...(s || { trail: w.trail.slice(0, n) }), prev: '', beside: 0 });
}
const leave = () => isFocus() ? backTo(way().trail.length - 1) : go({ item: '' });
/** What the arrows go through: the list it was opened from, or all of the product's pictures, so a link to one works too. */
const neighbours = () => { const L = way().list, [pid, file] = V.item.startsWith('picture:') ? V.item.slice(8).split('|') : [], p = file && D.products.find(x => x.id === pid), x = p?.pictures.find(y => y.file === file); return !x ? L : p.pictures.filter(y => (y.kind === 1) === (x.kind === 1)).map(y => `picture:${pid}|${y.file}`); };
function step(by) {
  if (V.th && way().beside) return afterClose(() => step(by));
  const L = neighbours(), i = L.indexOf(V.item); if (i >= 0 && L[i + by]) go({ item: L[i + by], big: true }, history.state, true); }
const rowOf = (item, from) => { const L = [...document.querySelectorAll(`${isFocus() ? '#side' : '#body'} [data-item="${CSS.escape(item)}"]`)].filter(x => x.offsetParent); return L.find(x => from && x.closest('.panel')?.querySelector('h2')?.textContent.startsWith(from)) || L.find(x => x.matches('.pin')) || L[0]; };
const nameLevel = (e, n) => { if (e) e.style.viewTransitionName = n < 0 ? '' : 'level' + n; };
/** The page is level 0 and each item one more, so the browser can turn a row into a sheet and a sheet into an edge. */
function levels() { document.querySelectorAll('[data-lit]').forEach(e => { nameLevel(e, -1); delete e.dataset.lit; }); const n = isFocus() ? $('#trail').children.length : 0; nameLevel($('#page'), n ? -1 : 0); nameLevel($('#side'), n || -1); [...$('#trail').children].forEach((e, i) => nameLevel(e, i)); return n; }
const light = (e, n) => { if (e) { nameLevel(e, n); e.dataset.lit = 1; } };
let onScreen = null; // what is on screen now, to tell opening from going back
function move() {
  const o = V, was = onScreen || { trail: [], from: '' }; if (isFocus()) spot[V.item] = $('#side').scrollTop; readUrl(); closing = false; const w = way();
  if (D && o.th !== V.th && bareUrl(urlOf(o)) === bareUrl(urlOf(V))) return turn(o.th);
  if (o.item !== V.item) { aside = false; note = ''; } if (o.sec !== V.sec || o.p !== V.p || o.f !== V.f) more = 1;
  const same = o.sec === V.sec && o.p === V.p, a = o.item && o.item !== 'chief:' ? was.trail.length + 1 : 0, z = isFocus() ? w.trail.length + 1 : 0;
  if (!D || !same || o.item === V.item || !a && !z || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(); if (same && z < a) glow(rowOf(o.item, was.from)); return; }
  const next = V; V = o; const n = levels(); if (z > a) light(rowOf(next.item, w.from), n + 1); V = next;
  const t = document.startViewTransition(() => { draw(); const m = levels(); if (z < a) { const r = rowOf(o.item, was.from); r?.scrollIntoView({ block: 'nearest' }); light(r, m + 1); } });
  t.finished.then(() => { document.querySelectorAll('[data-lit]').forEach(e => { nameLevel(e, -1); delete e.dataset.lit; }); if (z < a) glow(rowOf(o.item, was.from)); });
}
function glow(e) { if (!e) return; e.classList.add('glow'); e.focus({ preventScroll: true }); setTimeout(() => e.classList.remove('glow'), 1500); }

// ---------- words
const pn = id => D.products.find(p => p.id === id)?.name || D.companies[id] || '';
const inside = p => !V.p || p === V.p || p.startsWith(V.p + '/'); // a company page covers its products
const one = () => D.products.find(p => p.id === V.p);
const mine = L => L.filter(x => inside(x.p));
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const day = t => sameDay(t, D.now) ? 'Today' : sameDay(t, D.now - 864e5) ? 'Yesterday' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() !== new Date(D.now).getFullYear() && { year: 'numeric' }) });
const when = t => sameDay(t, D.now) ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase() : day(t);
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
// A full path is noise: show only the last name in it. Commands in code marks stay whole, so they can be copied.
const PATH = /(^|[\s("'[])((?:~|\/(?:Users|home|private|tmp|var|opt|Volumes))\/[^\s`"'),;:\]|]*)/g, lastName = f => f.replace(/\/+$/, '').split('/').at(-1);
const short = s => s.replace(/`(?:~|\/(?:Users|home|private|tmp|var|opt|Volumes))\/[^`\s]*`|`[^`]*`/g, x => /^`[~/][^\s]*`$/.test(x) ? '`' + lastName(x.slice(1, -1)) + '`' : x).split(/(`[^`]*`)/).map((x, n) => n % 2 ? x : x.replace(PATH, (_, a, f) => a + lastName(f))).join('');
const inline = s => esc(short(s)).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,:;]|$)/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
const bare = s => s.replace(/[*`_>#]/g, '').replace(/\s+/g, ' ').trim();
const link = s => esc(short(s.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '\u0001$1\u0002$2\u0003'))).replace(/(^|[\s(])(https:\/\/[^\s<)\u0001-\u0003]*[^\s<).,;:\u0001-\u0003])/g, '$1\u0001$2\u0002$2\u0003').replace(/\u0001(.*?)\u0002(.*?)\u0003/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
const REC = '<span class="rec">Recommended</span>', MARK = { '✅': 'good', '⚠️': 'warnm', '⚠': 'warnm', '❓': 'open', '❌': 'bad' };
// The same marks as inline(), but links work too. Only for text that is not inside a button.
const rich = s => link(s).replace(/`\[y\]`|\[y\]/g, REC).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,:;]|$)/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
// A question with numbered options becomes buttons. Pressing one writes the answer in the box; the person still sends it.
function askCard(lines) {
  const L = lines.filter(l => l.trim()), opts = L.filter(l => /^\s*\d+\.\s/.test(l)), rest = L.filter(l => !opts.includes(l));
  const o = opts.map(l => { const [, n, t] = l.match(/^\s*(\d+)\.\s+(.*)/), m = t.match(/^\*\*(.+?)\*\*[:.]?\s*(.*)$/), y = /\[y\]/.test(t), c = x => inline(x.replace(/`?\[y\]`?/g, '').replace(/^\s*[:.,]\s*|\s+$/g, '')); return `<button class="opt ${y ? 'yes' : ''}" data-answer="${esc(n + '. ' + bare((m ? m[1] : t).replace(/`?\[y\]`?/g, '')).replace(/:$/, ''))}"><i>${n}</i><span><b>${c(m ? m[1].replace(/:$/, '') : t)}</b>${y ? REC : ''}${m && m[2].trim() ? `<small>${c(m[2].replace(/^\W*[a-z]/, x => x.toUpperCase()))}</small>` : ''}</span></button>`; }).join('');
  return `<div class="ask">${rest.map((l, n) => `<p${n ? '' : ' class="q"'}>${rich(l)}</p>`).join('')}${o}</div>`;
}
function md(text) {
  const L = text.replace(/\r/g, '').split('\n'), out = []; let list = '';
  const end = () => { if (list) out.push(`</${list}>`); list = ''; };
  for (let n = 0; n < L.length; n++) {
    const l = L[n], take = ok => { const G = []; while (n < L.length && ok(L[n])) G.push(L[n++]); n--; return G; };
    if (/^\s*```/.test(l)) { end(); n++; const G = []; while (n < L.length && !/^\s*```/.test(L[n])) G.push(L[n++]); out.push(`<pre>${esc(G.join('\n'))}</pre>`); continue; }
    if (/^\s*\|/.test(l)) {
      end(); const G = take(x => /^\s*\|/.test(x)), cells = x => x.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => rich(c.trim())), head = /^[\s|:-]+$/.test(G[1] || ''), body = head ? G.slice(2) : G;
      out.push(`<div class="tbl"><table>${head ? `<thead><tr>${cells(G[0]).map(c => `<th>${c}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map(r => `<tr>${cells(r).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
    }
    if (/^\s*>/.test(l)) { end(); const G = take(x => /^\s*>/.test(x)).map(x => x.replace(/^\s*>\s?/, '')); out.push(/\?|\[y\]/.test(G.join(' ')) && G.some(x => /^\s*\d+\.\s/.test(x)) ? askCard(G) : `<blockquote>${G.filter(x => x.trim()).map(x => `<p>${rich(x)}</p>`).join('')}</blockquote>`); continue; }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(l)) { end(); out.push('<hr>'); continue; }
    const li = l.match(/^(\s*)(?:([-*•])|(\d+)[.)])\s+(.*)/), h = l.match(/^#+\s+(.*)/);
    if (li) {
      const kind = li[2] ? 'ul' : 'ol'; if (list !== kind && !(list && li[1].length > 1)) { end(); out.push(kind === 'ol' ? `<ol start="${li[3]}">` : '<ul>'); list = kind; }
      const mark = Object.keys(MARK).find(m => li[4].startsWith(m));
      out.push(`<li class="${mark ? 'mark ' + MARK[mark] : ''} ${li[1].length > 1 ? 'deep' : ''}">${mark ? `<span class="ic">${{ good: '✓', warnm: '!', open: '?', bad: '×' }[MARK[mark]]}</span><span>${rich(li[4].slice(mark.length).trim())}</span>` : rich(li[4])}</li>`);
    } else if (h) { end(); out.push(`<h2>${rich(h[1])}</h2>`); }
    else if (l.trim()) { end(); out.push(`<p>${rich(l)}</p>`); }
    else if (!/^\s*(?:[-*•]|\d+[.)])\s/.test(L[n + 1] || '')) end();
  }
  end(); return `<div class="md">${out.join('')}</div>`;
}

// ---------- pieces
// Each product keeps one color, so it can be found without reading
const tile = id => `<i class="tile k${Math.max(0, D.products.map(p => p.id).sort().indexOf(id)) % 8}">${esc((pn(id) || '?')[0].toUpperCase())}</i>`;
const src = (p, f) => `/picture?p=${encodeURIComponent(p)}&f=${encodeURIComponent(f)}`;
const open = (kind, id) => `data-item="${esc(kind + ':' + id)}"`;
const row = (at, name, sub, right, tone = '') => `<button class="row ${at.includes(`"${esc(V.item)}"`) && V.item ? 'sel' : ''}" ${at}><span><b>${name}</b>${sub ? `<p class="clip">${sub}</p>` : ''}</span><i class="${tone}">${right}</i></button>`;
const none = t => `<p class="none">${t}</p>`;
// The fullest of the newest screens: a small file is mostly empty space
const cover = p => [...p.pictures].sort((a, b) => b.kind - a.kind || b.at - a.at).slice(0, 8).sort((a, b) => b.kind - a.kind || b.size - a.size)[0];
const quiet = p => p.last < D.now - 7 * 864e5 && !D.chats.some(c => c.p === p.id);
const low = s => s.replace(/^(Today|Yesterday)$/, x => x.toLowerCase());
const shot = (p, x, at) => `<button class="pic" ${at}>${x ? `<img loading="lazy" alt="${esc(x.name)}" src="${src(p.id, x.file)}">` : '<span>No picture in this repo yet</span>'}</button>`;
const TONE = { 'Asks you': 'w', Working: 'on' };
const ORDER = { 'Asks you': 0, Working: 1, Idle: 2 };
const chatRow = c => row(open('chat', c.id), esc(c.name), c.question ? inline(c.question.split('\n')[0]) : esc(short(c.asked.split('\n')[0])), `${one() ? '' : esc(pn(c.p)) + ' &nbsp; '}${c.state}, ${when(c.at)}`, TONE[c.state]);
const chatsNow = L => L.length ? [...L].sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.at - a.at).map(chatRow).join('') : none('No chats are open.');
const subject = s => { const T = s.topics.map(id => D.topics.find(t => t.id === id)).filter(Boolean); return `${s.know ? `<p class="know">${esc(s.know)}</p>` : ''}${s.facts.map(f => `<button class="fct" ${open('topic', f.topic)}>${esc(f.text)}</button>`).join('')}<p class="from"><span>From</span> ${T.map(t => `<button class="a" ${open('topic', t.id)}>${esc(t.name)}</button>`).join('')}</p>`; };
// The product's features by area. "on" is the column: works, being built, planned.
function areas(p) {
  const d = D.digest['map:' + p.id], C = p.useCases, on = s => ['done', 'verified', 'works'].includes(s) ? 0 : s === 'building' ? 1 : 2, one = c => ({ id: c.id, title: c.title, on: on(c.status), checked: c.status === 'verified', c });
  if (C.length) { const at = Object.fromEntries(C.map(c => [c.id, c])), seen = new Set(d?.areas?.flatMap(a => a.features)), L = d && !d.draft ? d.areas.map(a => ({ name: a.name, F: a.features.filter(id => at[id]).map(id => one(at[id])) })) : [], rest = Object.values(at).filter(c => d?.draft || !seen.has(c.id)); if (rest.length) L.push({ name: L.length ? 'New' : 'Everything', F: rest.map(one) }); return { L }; }
  return d?.draft ? { draft: true, L: d.areas.map(a => ({ name: a.name, F: a.features.map(f => ({ title: f.title, on: on(f.status) })) })) } : null;
}
// The long text of past chats, read only when something needs it
let past = null, asking = false;
function needPast() { if (past || asking) return past; asking = true; fetch('/api/past').then(r => r.json()).then(x => { past = { topics: new Map(x.topics.map(t => [t.id, t])), decisions: new Map(x.decisions.map(d => [d.id, d])) }; draw(); if (!$('#finder').hidden) $('#finder input').dispatchEvent(new Event('input')); }).finally(() => { asking = false; }); return null; }
const topicRow = t => row(open('topic', t.id), esc(t.name), esc(t.outcome), `${one() ? '' : esc(pn(t.p)) + ' &nbsp; '}${when(t.at)}`);
// ---------- decisions: one list from the repo's documents and past chats
let listed = {};
const decided = () => { if (listed.D !== D) { const L = listOf(D); listed = { D, L, at: new Map(L.map(x => [x.item, x])) }; } return listed; };
const nick = x => x.id || `“${x.say.length > 60 ? x.say.slice(0, 58).trimEnd() + '…' : x.say}”`, nicks = I => I.map(i => decided().at.get(i)).filter(Boolean).map(x => esc(nick(x))).join(', ');
const whoDecided = x => esc(x.by) || 'Not said who', fromWhere = x => x.from === 'here' ? 'Recorded here' : x.from === 'chat' ? 'Chat' : x.chats.length ? 'Repo and chat' : 'Repo';
const decRow = x => `<button class="row dec ${stillHolds(x) ? '' : 'off'} ${V.item === x.item ? 'sel' : ''}" data-item="${esc(x.item)}"><span><b>${inline(x.say)}</b>${x.replacedBy.length ? ` <em class="pill">Replaced by ${nicks(x.replacedBy)}</em>` : x.off ? ' <em class="pill">No longer holds</em>' : x.changedBy.length ? ` <em class="pill w">Partly changed by ${nicks(x.changedBy)}</em>` : x.near.length ? ` <em class="pill">Mentioned with ${nicks(x.near)}, read both</em>` : ''}<small>${[esc(x.id), whoDecided(x), fromWhere(x), ...x.uses.map(u => `<span>${esc([u.id, ...u.needs].join(' '))}</span>`), one() ? '' : esc(pn(x.p))].filter(Boolean).join(' · ')}</small></span><i>${day(x.at)}</i></button>`;
const howMany = L => { const off = L.filter(x => !stillHolds(x)).length; return many(L.length, 'decision') + (off ? `, ${off} no longer ${off === 1 ? 'holds' : 'hold'}` : ''); };
const decParts = P => P.map(g => `${g.title ? `<h3>${esc(g.title)} <small>${g.L.length}</small></h3>` : ''}${g.L.map(decRow).join('')}`).join('');
/** The view and the words typed are both in the address, as view|words. */
const decView = () => { const [v, q = ''] = V.f.split('|'); return [['use', 'session'].includes(v) ? v : 'all', plainUrl(q)]; };
const found = {}; // written decisions with the typed words in their full text, which stays on the server
function inText(q) { if (q.length > 2 && !found[q]) { found[q] = new Set(); fetch('/api/words?q=' + encodeURIComponent(q)).then(r => r.json()).then(L => { found[q] = new Set(L); drawDecs(); if (!$('#finder').hidden && $('#finder input').value.trim() === q) look(q); }).catch(() => { delete found[q]; }); } return found[q] || new Set(); }
function decList() {
  const [view, q] = decView(), w = q.toLowerCase().split(/\s+/).filter(Boolean), all = mine(decided().L), T = q.trim() && inText(q.trim()), cases = new Map(D.products.flatMap(p => p.useCases.map(c => [p.id + c.id, c])));
  const words = x => [x.id, x.say, x.by, pn(x.p), ...x.chats.map(c => c.name), ...x.uses.flatMap(u => { const c = cases.get(x.p + u.id); return [u.id, c.title, ...c.needs.filter(n => u.needs.includes(n.id)).flatMap(n => [n.id, n.title])]; })].join(' ').toLowerCase(), L = !w.length ? all : all.filter(x => T.has(x.item) || (s => w.every(y => s.includes(y)))(words(x)));
  if (!L.length) return all.length ? none('No decision matches.') : scope().some(p => p.lost) ? '' : none('No decisions found. Write them in the repo, or connect past chats with topicsDb in the settings file.');
  const most = 300 * more, rest = (n, what) => n > 0 ? `<p><button class="btn" data-more>Show more, ${many(n, what)} left</button></p>` : '';
  if (view === 'all') { let left = 0; return [['Still holds', stillHolds], ['No longer holds', x => !stillHolds(x)]].map(([t, f]) => { const M = L.filter(f), n = M.length; left += Math.max(0, n - most); return n ? panel(t, M.slice(0, most).map(decRow).join(''), { note: many(n, 'decision') }) : ''; }).join('') + rest(left, 'decision'); } // each part has its own room, so a long first part never empties the second
  const G = groupsOf(L, view, D); let room = most; const shown = G.filter(g => { const fits = room > 0; room -= g.L.length; return fits; });
  return shown.map(g => `<section class="panel"><header><h2>${esc(g.title)}<small>${g.id ? esc(g.id) + ', ' : ''}${!one() && g.p ? esc(pn(g.p)) + ', ' : ''}${g.at ? low(day(g.at)) + ', ' : ''}${howMany(g.L)}</small></h2>${g.item ? `<button class="a" data-item="${esc(g.item)}" aria-label="Open ${esc(g.title)}">Open</button>` : ''}</header>${decParts(g.parts)}</section>`).join('') + rest(G.length - shown.length, 'group');
}
/** Only the list, so what is being typed is left alone. */
function drawDecs() { if (V.sec !== 'decisions' || !$('#decs')) return; $('#decs').innerHTML = decList(); toc($('#toc'), $('#body')); here(); }
const toDec = i => { const x = decided().at.get(i); return x ? `<button class="a" data-item="${esc(i)}">${x.id ? esc(x.id) + ': ' : ''}${inline(x.say)}</button>` : ''; };
/** Whether a decision holds, and everything it links to. */
function aboutDec(x) {
  const p = D.products.find(y => y.id === x.p), fact = (k, v) => v ? `<div class="fact"><span class="m">${k}</span><span>${v}</span></div>` : '', list = I => I.map(toDec).join('<br>'), C = x.uses.map(u => [u, p.useCases.find(c => c.id === u.id)]);
  return `<p class="${stillHolds(x) ? 'm' : 'warn'}">${stillHolds(x) ? `Still holds${x.changedBy.length ? ', but partly changed' : ''}` : 'No longer holds'}. Decided by ${yours(x) ? x.by.replace('You, an', 'you, with an').replace('You', 'you') : x.by ? esc(low(x.by.replace(/^An /, 'an '))) : 'someone the record does not name'}, ${low(day(x.at))}.</p><div class="ties">${fact('Replaced by', list(x.replacedBy))}${fact('Partly changed by', list(x.changedBy))}${fact('Replaces', list(x.replaces))}${fact('Changes', list(x.changes))}${fact('Mentioned with, read both', list(x.near))}${fact('Use case', C.map(([u, c]) => `<button class="a" ${open('case', x.p + '|' + c.id)}>${esc(c.title)}</button>${u.needs.map(n => `<br>${esc(n)}: ${esc(c.needs.find(y => y.id === n).title)}`).join('')}`).join('<br>'))}${fact('Session', x.chats.map(c => `<button class="a" ${open('chat', c.id)}>${esc(c.name || 'A chat without a name')}</button>`).join('<br>'))}${fact('Written in', esc(x.file || '').replaceAll('/', '/<wbr>'))}</div>`;
}
const decsIn = L => L.length ? `<h2>Decisions <small>${howMany(L)}</small></h2>` : '';
const prRow = (p, x) => row(open('pr', p.id + '|' + x.n), esc(x.title), `${one() ? '' : esc(p.name) + ', '}pull request ${x.n}${x.draft ? ', draft' : ''}, opened ${low(day(x.at))}`, x.checks, x.checks === 'Checks failed' ? 'w' : '');
const byDay = (L, f) => { let d = ''; return L.map(x => { const n = day(x.at), h = n !== d ? `<p class="day">${n}</p>` : ''; d = n; return h + f(x); }).join(''); };
const paged = (L, f) => byDay(L.slice(0, 60 * more), f) + (L.length > 60 * more ? `<p><button class="btn" data-more>Show more, ${L.length - 60 * more} left</button></p>` : '');
const chips = (L, now) => `<div class="chips">${L.map(([k, t]) => `<button data-f="${k}" aria-pressed="${k === now}">${t}</button>`).join('')}</div>`;
const done = c => c.status === 'verified', built = c => done(c) || c.status === 'done';
const current = p => p.milestones.find(m => m.cases.some(c => !done(c)));
const bar = m => { const n = m.cases.length || 1, v = m.cases.filter(done).length, b = m.cases.filter(built).length - v; return `<span class="bar" role="img" aria-label="${v} checked and ${b} built of ${m.cases.length}"><i class="v" data-w="${v / n * 100}"></i><i data-w="${b / n * 100}"></i></span>`; };
const STATUS = { verified: 'Checked', done: 'Built, not checked', building: 'Being built', planned: 'Planned', specced: 'Written up', idea: 'Idea' };
// Which milestone will deliver a use case, or did. When its own file and the milestones file disagree, say both.
const planOf = (p, c) => { const m = p.milestones.find(x => x.id === c.milestone), to = x => `<button class="a" ${open('milestone', p.id + '|' + x.id)}>${esc(x.name)}</button>`; return c.clash ? `<span class="warn"><b>Milestone unclear.</b> ${p.milestones.reduce((t, x) => t.replaceAll(esc(`"${x.name}" (${x.id})`), () => `${to(x)} (${esc(x.id)})`), esc(c.clash))}</span>` : m ? `${done(c) ? 'Delivered in' : 'Planned for'} ${to(m)}` : 'No milestone'; };
const caseRow = p => c => row(open('case', p.id + '|' + c.id), esc(c.title), c.clash ? 'Milestone unclear' : '', STATUS[c.status] || esc(c.status) || 'Not written yet', c.status === 'building' ? 'on' : '');
const milestones = p => p.milestones.map(m => {
  const id = p.id + '/' + m.id, o = openMs[id] ?? m === current(p), v = m.cases.filter(done).length;
  return `<button class="ms" data-ms="${esc(id)}" data-o="${o ? 1 : ''}" aria-expanded="${o}"><span>${o ? '▾' : '▸'}</span><b>${esc(m.name)}</b><small>${v === m.cases.length && v ? 'All checked' : `${v} of ${m.cases.length} checked`}</small>${bar(m)}</button>${o ? `<div class="sub">${m.cases.map(caseRow(p)).join('')}</div>` : ''}`;
}).join('');
const panel = (title, body, { note = '', to = '', all = '', cls = '' } = {}) => `<section class="panel ${cls}"><header><h2>${title}${note ? `<small>${note}</small>` : ''}</h2>${to ? `<button class="a" data-go="${to}">${all}</button>` : ''}</header>${body}</section>`;
const line1 = (at, name, right = '', tone = '') => `<button class="line ${V.item && at.includes(`"${esc(V.item)}"`) ? 'sel' : ''}" ${at}><span>${name}</span><i class="${tone}">${right}</i></button>`;
// One line on where a chat is: what it last said, or what it was asked
const gist = c => bare(short((c.said || c.asked).split('\n').find(l => l.trim()) || '')).slice(0, 200);
const ask1 = c => bare(short(c.question.split('\n')[0])).replace(/^\d+\.\s*|\s*\[y\]/g, '');
const asks = L => L.filter(c => c.state === 'Asks you').sort((a, b) => b.at - a.at);
const RUN = { starting: 'Starting', working: 'An agent is on it', review: 'Ready to look at', merged: 'Merged', closed: 'Closed', failed: 'Stopped', late: 'No result after 6 hours', asks: 'Asks you', blocked: 'Stuck on a permission', ready: 'Ready to look at', proposed: 'Waiting for your OK' };
const NEEDS = ['review', 'failed', 'late', 'asks', 'blocked', 'ready', 'proposed'];
const runs = () => mine(D.drive.runs).toReversed();
const runRow = r => line1(r.state === 'review' ? open('pr', r.p + '|' + r.pr) : open('run', r.id), `${esc(r.title)}${one() ? '' : ` <small>${esc(pn(r.p))}</small>`}`, RUN[r.state], NEEDS.includes(r.state) ? 'w' : ['starting', 'working'].includes(r.state) ? 'on' : '');
// What the merge rules would do with an agent's pull request. Shown only: the buttons work as before.
const RISK = { low: 'Low risk', split: 'Can be split', high: 'High risk' }, WOULD = { merge: 'Would merge', split: 'Would split it', fix: 'Would send it back', owner: 'Would ask you' };
const reviewBox = r => {
  const v = r?.review, list = (t, L) => L.length ? `<h2>${t}</h2><ul>${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; if (!r?.reviews?.length) return '';
  if (!v) return r.reviews.at(-1).stale === 'unread' ? '<h2>If the ADE merged by itself</h2><p><em class="pill w">Not known</em> The rules of this repo could not be read, so the last review does not count for now.</p><h2>What the agent says</h2>' : '<h2>If the ADE merged by itself</h2><p>The change, its description or the rules of this repo changed, so the last review no longer counts. It is reviewed again after its checks pass.</p><h2>What the agent says</h2>';
  return `<h2>If the ADE merged by itself</h2><p><em class="pill ${v.risk === 'low' ? 'on' : 'w'}">${RISK[v.risk]}</em> ${esc(v.reason)}</p><p><b>${{ merge: 'It would merge this without you.', split: 'It would have this split into smaller changes.', fix: `It would send the problems back to the agent, round ${v.round} of 3.`, owner: 'It would ask you.' }[v.next]}</b>${v.ask && v.ask !== v.reason ? ' ' + esc(v.ask) + '.' : ''}${v.yes ? ` If merged: ${esc(v.yes)}` : ''}</p>${list('Facts that always need you', v.hard.map(h => h.why + (h.where ? ` (${h.where})` : '')))}${list(v.asked === false ? 'Signs, not looked into because the facts already decide' : 'Signs the reviewer looked into', (v.signs || []).map(s => `${s.why} (${s.where})${v.asked === false ? '' : `: ${{ yes: 'real', no: 'not a danger', unsure: 'not sure' }[s.real] || 'not answered'}${s.said ? '. ' + s.said : ''}`}`))}${list('Problems found', v.problems)}${list('Questions for you', v.questions)}${list('The smaller changes', v.parts)}<p class="m">${v.failed ? 'The review did not finish' : v.asked === false ? 'Decided by the facts alone, without a reviewer' : `Reviewed by ${esc(v.by)}, which did not write it`}, ${low(when(v.at))}, at commit ${esc(v.head.slice(0, 7))}. Shown only: nothing was merged or sent.</p><h2>What the agent says</h2>`;
};
const reviewRows = () => runs().filter(r => r.review || r.reviews?.at(-1).stale === 'unread').slice(0, 12).map(r => { const v = r.review, at = r.state === 'review' ? open('pr', r.p + '|' + r.pr) : open('run', r.id); return !v ? line1(at, `<b>${esc(r.title)}</b><small>${one() ? '' : esc(pn(r.p)) + ', '}the rules of this repo could not be read</small>`, 'Not known', 'w') : line1(r.state === 'review' ? open('pr', r.p + '|' + r.pr) : open('run', r.id), `<b>${esc(r.title)}</b><small>${one() ? '' : esc(pn(r.p)) + ', '}${v.problems.length ? 'problem found' : RISK[v.risk].toLowerCase()}: ${esc(v.problems[0] || v.reason)}</small>`, WOULD[v.next], v.next === 'owner' ? 'w' : v.next === 'merge' ? 'on' : ''); }).join('');
// Changes to what the ADE keeps: a button, or an assistant, makes them the same way, and each can be undone
const edit = (tool, args) => `data-edittool="${tool}" data-args="${esc(JSON.stringify(args))}"`;
const dateOf = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const changes = ids => (ids || []).map(i => D.edits.log.find(e => e.id === i)).filter(Boolean).map(changeRow).join('');
const changeRow = e => `<p class="chg ${e.undone ? 'off' : ''}"><span>${esc(e.text)}</span>${e.undone ? '<i>Undone</i>' : `<button class="a" data-undo="${e.id}">Undo</button>`}</p>`;
/** Saved for later: a whole checklist, one whose open steps are all saved, or a chat's question until it says something new */
const laterOf = g => { const x = D.edits.later['guide:' + g.id], S = g.steps.filter(s => !s.done); return x ? { ...x, item: g.id } : S.length && S.every(s => s.later) ? { until: Math.min(...S.map(s => s.later.until || Infinity)) % Infinity || 0, item: S[0].id } : null; };
const chatLater = c => { const x = D.edits.later['chat:' + c.id]; return x && x.at === c.at ? x : null; };
const laterPanel = () => {
  const back = x => x.until ? 'Back ' + dateOf(x.until) : 'No date', L = [...mine(D.guides).filter(g => !g.sent && laterOf(g)).map(g => line1(open('guide', g.id), `<b>${esc(g.title)}</b><small>${one() ? '' : esc(pn(g.p)) + ', '}${many(g.steps.filter(s => !s.done).length, 'step')} left</small>`, back(laterOf(g)))), ...mine(D.chats).filter(c => c.state === 'Asks you' && chatLater(c)).map(c => line1(open('chat', c.id), `<b>${esc(ask1(c))}</b><small>${one() ? '' : esc(pn(c.p)) + ', '}${esc(c.name)}</small>`, back(chatLater(c))))];
  return L.length ? panel('Saved for later', L.join('')) : '';
};
// Only what is stopped until the person does something
const stopped = () => [
  ...D.launch.asks.map(a => ({ item: 'launch:' + a.id, p: a.p, title: `Launch ${pn(a.p)}?`, sub: `${a.by} asks for it`, at: a.at })),
  ...D.guides.filter(g => !g.sent && !laterOf(g)).toReversed().map(g => { const n = g.steps.filter(s => s.done).length; return { item: 'guide:' + g.id, p: g.p, title: g.title, sub: n === g.steps.length ? 'All steps done, tell the agent' : `${n} of ${many(g.steps.length, 'step')} done`, pill: 'Steps for you' }; }),
  ...D.drive.runs.filter(r => NEEDS.includes(r.state)).toReversed().map(r => r.state === 'review' ? { item: `pr:${r.p}|${r.pr}`, p: r.p, title: `Merge "${r.title}"?`, sub: (v => v ? v.problems.length ? `Problem found: ${v.problems[0]}` : `${RISK[v.risk]}: ${v.reason}` : 'An agent finished this')(r.review), at: r.at } : { item: 'run:' + r.id, p: r.p, title: r.title, sub: short(r.note || RUN[r.state]), at: r.at }),
  ...asks(D.chats).filter(c => !chatLater(c)).map(c => ({ item: 'chat:' + c.id, p: c.p, title: ask1(c), sub: c.name, at: c.at }))];
const waitRow = (x, at, named) => `<button ${at}>${named ? tile(x.p) : ''}<span><b>${esc(x.title)}</b><small>${named ? esc(pn(x.p) || 'No product') + ', ' : ''}${esc(x.sub)}</small></span><i>${x.pill ? `<em class="pill w">${x.pill}</em>` : when(x.at)}</i></button>`;
// In the order the chief of staff sorted it, in its words, and under the product each is really about. What is not sorted yet comes last.
const cardOf = item => D.inbox.cards[item];
const sentTo = x => { const g = D.inbox.going[x.item]; return g && !g.error && g.seenAt === x.at; }; // answered, and on its way
const ranked = () => { const at = new Map(D.inbox.order.map((id, n) => [id, n])); return stopped().filter(x => !sentTo(x)).map((x, n) => { const c = cardOf(x.item); return { ...x, ...(c && { title: c.title, p: c.p }), c, n: at.get(x.item) ?? 1000 + n }; }).sort((a, b) => a.n - b.n); };
const waiting = () => ranked().filter(x => !x.c || x.c.put === 'decide'), away = () => ranked().filter(x => x.c && x.c.put !== 'decide');
const needs = () => { const L = waiting().filter(x => inside(x.p)), top = one() ? L : L.slice(0, 5); return (L.length ? panel('Needs you', top.map(x => waitRow(x, one() ? `class="line" data-item="${esc(x.item)}"` : `class="line" data-card="${esc(x.item)}"`, !one())).join('') + (one() ? '' : (n => n ? `<button class="line" data-card="${esc(away().find(x => inside(x.p)).item)}"><span class="m">${many(n, 'more item')} set aside as settled, repeated or not ready</span></button>` : '')(away().filter(x => inside(x.p)).length)), { cls: 'need', ...(!one() && !V.p && { to: 'needs', all: L.length > 5 ? `All ${L.length}` : 'One at a time' }) }) : '') + laterPanel(); };
// ---------- "Needs you", one decision at a time
const nowCard = () => { const id = decodeURIComponent(V.f || ''), L = waiting(); return [...L, ...away()].find(x => x.item === id) || L[0]; };
let chosen = {}, inView = { key: '', at: 0 }; // answers picked but not sent, by question. inView: the card on screen, and since when
const ofCard = x => x.item + '|' + x.at, picks = x => x.c.asks.map((a, n) => chosen[ofCard(x)]?.[n] ?? a.best);
/** The card on screen stays until the person moves on, whatever a new sort puts first. */
function pin() { const x = V.sec === 'needs' && nowCard(); if (!x) return; const f = encodeURIComponent(x.item), key = ofCard(x) + (x.c?.title || ''); if (V.f !== f) { V.f = f; history.replaceState(history.state, '', urlOf(V)); } if (key !== inView.key) inView = { key, at: Date.now() }; }
const words = x => { const P = picks(x); return x.c.asks.length === 1 ? x.c.asks[0].options[P[0]]?.label : P.every(n => n >= 0) ? x.c.asks.map((a, n) => `${a.name}: ${a.options[P[n]].label}`).join('\n') : ''; };
function queue() {
  const now = nowCard()?.item, L = waiting(), A = away(), name = x => esc(x.c?.label || x.title), row = (x, i) => `<div class="qi ${x.item === now ? 'cur' : ''} ${i < 0 ? 'quiet' : ''}">${tile(x.p)}<button data-card="${esc(x.item)}" ${x.item === now ? 'aria-current="true"' : ''}>${name(x)}</button>${i < 0 ? '' : `<span class="mv"><button data-move="-1" data-of="${esc(x.item)}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button data-move="1" data-of="${esc(x.item)}" aria-label="Move down" ${i < L.length - 1 ? '' : 'disabled'}>↓</button></span>`}</div>`;
  const soon = Object.entries(D.inbox.going).filter(([, g]) => g.state === 'soon' || g.state === 'sending').map(([id, g]) => `<div class="soon"><span><b>${esc(cardOf(id)?.label || D.chats.find(c => 'chat:' + c.id === id)?.name || 'Answer')}</b>${esc(g.text)}</span>${g.state === 'soon' ? `<button class="btn" data-unsend="${esc(id)}">Undo</button>` : ''}</div>`).join('');
  return `${soon ? `<h2>Being sent</h2>${soon}` : ''}<h2>In this order<i>${L.length}</i></h2>${L.map(row).join('') || '<p class="m">Nothing</p>'}${A.length ? `<h2>Not for you now<i>${A.length}</i></h2>${A.map(x => row(x, -1)).join('')}` : ''}${D.inbox.busy ? '<p class="busy">Sorting</p>' : ''}`;
}
function decision() {
  const x = nowCard(), L = waiting(), c = x?.c; if (!x) return `<section class="panel one"><h1>Nothing needs you</h1><p class="m">Questions from your agents appear here, one at a time.</p></section>` + laterPanel();
  const [kind, id] = [x.item.slice(0, x.item.indexOf(':')), x.item.slice(x.item.indexOf(':') + 1)], who = `<p class="who">${tile(x.p)}${esc(pn(x.p) || 'No product')}<span>${c && c.put !== 'decide' ? 'Not for you now' : `${L.indexOf(L.find(y => y.item === x.item)) + 1} of ${L.length}`}</span></p>`, g = D.inbox.going[x.item];
  const all = ITEM[kind]?.(id)?.[1] || '', head = `${who}<h1>${esc(x.title)}</h1>${g?.error ? `<p class="warn">Your answer was not sent. ${esc(g.error)}</p>` : ''}`;
  if (!c) return `<section class="panel one">${who}<div class="whole">${all}</div></section>`;
  if (c.put !== 'decide') return `<section class="panel one">${head}<p>${esc(c.reason)}</p><p><button class="btn" data-putback="${esc(x.item)}">Put it back in the list</button><button class="btn" ${open(kind, id)}>See all of it</button></p></section>`;
  const P = kind === 'chat' ? picks(x) : [], pic = c.picture ? `<button class="flat" ${open('picture', x.p + '|' + c.picture)}><img class="cpic" alt="${esc(c.title)}" src="${src(x.p, c.picture)}"></button>` : '';
  const ask = kind !== 'chat' ? '' : c.asks.length === 1 ? `<div class="opts">${c.asks[0].options.map((o, n) => `<button class="o ${n === c.asks[0].best ? 'y' : ''}" data-reply="${n}"><kbd>${n + 1}</kbd><span><b>${esc(o.label)}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}</span>${n === c.asks[0].best ? '<i>Recommended ↵</i>' : ''}</button>`).join('')}</div>`
    : c.asks.length ? c.asks.map((a, k) => `<div class="part"><h3>${esc(a.name)}</h3><div class="picks" role="radiogroup">${a.options.map((o, n) => `<button role="radio" aria-checked="${P[k] === n}" data-choose="${k}:${n}">${esc(o.label)}${n === a.best ? REC : ''}</button>`).join('')}</div></div>`).join('') + `<button class="btn main" data-reply ${words(x) ? '' : 'disabled'}>Send these ${c.asks.length} answers</button>` : '<p class="m">Write your answer below.</p>';
  const chat = kind === 'chat' && D.chats.find(y => y.id === id), own = chat?.question ? `<div class="own"><small>In the agent's own words</small>${md(chat.question)}</div>` : '';
  const later = kind === 'chat' ? `<p class="under"><button class="btn" ${edit('save_for_later', { item: id })}>Answer later</button><button class="btn" ${open('chat', id)}>See the chat</button><small>Asked ${low(when(x.at))} in "${esc(x.sub)}"</small></p>` : '';
  return `<section class="panel one">${head}<p class="first">${esc(c.why)}</p>${pic}${c.facts.length ? `<ul>${c.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${own}${ask}${later}<div class="talkabout">${chiefChips(x.item)}</div>${kind === 'chat' ? '' : `<div class="whole">${all}</div>`}</section>`;
}

// ---------- "Agents": what each one is doing now, as a timeline or as a graph
let crew = null, crewKey = '', crewBusy = false;
async function readCrew() { if (crewBusy) return; crewBusy = true; try { const r = await fetch('/api/agents'); if (!r.ok) return; const t = await r.text(); if (t === crewKey) return; const f = document.activeElement; if (crew && (!getSelection().isCollapsed || f?.dataset.draft || f?.closest('#term'))) return; crewKey = t; crew = JSON.parse(t); if (V.sec !== 'agents') return; const on = f?.closest('#body') && (f.dataset.item || f.dataset.card), x = $('.gwrap')?.scrollLeft; draw(); redraft(); if (x) $('.gwrap').scrollLeft = x; if (on) $(`#body [data-item="${CSS.escape(on)}"], #body [data-card="${CSS.escape(on)}"]`)?.focus({ preventScroll: true }); } catch { /* the next look tries again */ } finally { crewBusy = false; } }
const CREW = { Working: 'Working', 'Asks you': 'Waiting for you', Idle: 'Finished' };
const nowOf = c => c.state === 'Working' ? c.now || (c.helpers.some(h => h.on) ? 'Waiting for its helpers' : 'Thinking') : c.state === 'Asks you' ? cardOf('chat:' + c.id)?.title || (x => x?.question ? ask1(x) : 'It asked you something')(D.chats.find(x => x.id === c.id)) : c.bars.length ? `Last active ${low(when((c.bars.at(-1)[1] + 1) * 6e4))}` : '';
const openCrew = c => c.state === 'Asks you' && cardOf('chat:' + c.id) ? `data-card="chat:${esc(c.id)}"` : open('chat', c.id);
function crewPage() {
  if (!crew) { readCrew(); return '<p class="m">Looking...</p>'; }
  const graph = V.f === 'graph', L = crew.chats, on = L.filter(c => c.state === 'Working'), H = L.flatMap(c => c.helpers), done = H.filter(h => !h.on).length, asks = L.filter(c => c.state === 'Asks you').length;
  const what = [on.length && many(on.length, 'chat'), H.length - done && many(H.length - done, 'helper'), crew.runs.length && many(crew.runs.length, 'agent') + ' in the cloud'].filter(Boolean).join(', ');
  if (crew.failed) return '<p class="warn">What the agents are doing could not be read just now.</p>'; const long = D.chats.filter(c => c.state === 'Asks you' && !L.some(x => x.id === c.id)).length;
  return `<div class="crewtop"><div><h1>${crew.working ? `${many(crew.working, 'agent')} working now` : 'No agents are working'}</h1><p class="m">${what}${what && asks ? '. ' : ''}${asks ? `${asks} waiting for you` : ''}${what || asks ? '.' : ''}</p></div>${chips([['', 'Timeline'], ['graph', 'Graph']], graph ? 'graph' : '')}</div>${graph ? crewGraph(L) : crewLines(L, done)}${long ? `<p class="m">${many(long, 'more chat')} asked you something over 3 hours ago. <button class="a" data-go="needs">See what needs you</button></p>` : ''}`;
}
function crewLines(L, done) {
  const from = crew.minute - crew.window, pc = m => Math.max(0, (m - from) / crew.window * 100), track = B => `<span class="tr">${B.map(([a, b]) => `<u style="left:${Math.min(pc(a), 99.3).toFixed(1)}%;width:${Math.max(.7, Math.min(pc(b + 1), 100) - pc(a)).toFixed(1)}%"></u>`).join('')}</span>`, all = V.f === 'helpers';
  const row = c => `<button class="crow ${c.state === 'Working' ? 'live' : ''}" ${openCrew(c)}><span class="cnm">${tile(c.p)}<span><b>${esc(pn(c.p) || 'No product')}</b><small>${esc(c.name)}</small></span></span>${track(c.bars)}<span class="cnow"><em class="pill ${TONE[c.state] || ''}">${CREW[c.state]}</em>${esc(nowOf(c))}</span></button>${c.helpers.filter(h => h.on || all).map(h => `<div class="crow kidrow ${h.on ? 'live' : ''}"><span class="cnm">${esc(h.name)}</span>${track(h.bars)}<span class="cnow">${h.on ? `Helper: ${esc(h.now || 'thinking')}` : 'Helper, finished'}</span></div>`).join('')}`;
  const cloud = r => `<div class="crow"><span class="cnm">${tile(r.p)}<span><b>${esc(pn(r.p) || 'No product')}</b><small>${esc(r.name)}</small></span></span><span class="tr since"><u style="left:${Math.min(pc(r.at / 6e4), 99).toFixed(1)}%;right:0"></u></span><span class="cnow"><em class="pill on">In the cloud</em>Started ${low(when(r.at))}. The ADE cannot see its steps.${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open it</a>` : ''}</span></div>`;
  return `<section class="panel lines"><div class="crow ax"><span></span><span class="hrs"><i>3 hours ago</i><i>2 hours</i><i>1 hour</i><i>Now</i></span><span>Doing now</span></div>${L.map(row).join('')}${crew.runs.map(cloud).join('') || (L.length ? '' : none('Nothing has run in the last 3 hours.'))}</section>${done ? `<p><button class="a" data-f="${all ? '' : 'helpers'}">${all ? 'Hide finished helpers' : `Show ${many(done, 'finished helper')}`}</button></p>` : ''}`;
}
/** You in the middle, your chats around you, and what each one started further out. Lines between chats are messages they sent each other. */
function crewGraph(L) {
  const W = Math.max(960, Math.min(1320, $('#page').clientWidth - 72)), CW = 216, HW = 168, YW = 104, CH = 106, HH = 46, G = 16, own = new Set();
  const N = L.map(c => { const same = L.filter(x => x.p === c.p), R = same[0] === c ? crew.runs.filter(r => r.p === c.p) : []; R.forEach(r => own.add(r.id)); const kids = [...c.helpers.filter(h => h.on).map(h => ({ name: h.name, sub: h.now || 'Thinking', on: true })), ...R.map(r => ({ name: r.name, sub: 'In the cloud', cloud: true, url: r.url }))]; return { c, kids, h: Math.max(CH, kids.length * (HH + 6) - 6) }; });
  for (const r of crew.runs.filter(x => !own.has(x.id))) N.push({ r, kids: [], h: CH });
  const sides = [[], []], tall = [0, 0]; for (const n of [...N].sort((a, b) => b.h - a.h)) { const s = tall[1] < tall[0] ? 1 : 0; sides[s].push(n); tall[s] += n.h + G; }
  const H = Math.max(420, ...tall) + 10, lines = [], boxes = [], at = new Map(), mid = H / 2, line = (x1, y1, x2, y2, cls) => { const d = (x2 - x1) / 2; lines.push(`<path class="${cls}" d="M${x1} ${y1}C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}"/>`); };
  const put = (x, y, w, h, cls, attr, html) => { const t = attr.startsWith('href') ? 'a' : attr ? 'button' : 'div'; boxes.push(`<${t} class="gn ${cls}" ${attr} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${html}</${t}>`); };
  sides.forEach((S, s) => { let y = (H - tall[s] + G) / 2; const cx = s ? W - HW - 40 - CW : HW + 40, inner = s ? cx : cx + CW, outer = s ? cx + CW : cx, hx = s ? W - HW : 0;
    for (const n of S) { const c = n.c, my = y + n.h / 2, live = !c || c.state === 'Working';
      line(W / 2, mid, inner, my, live ? 'on' : c.state === 'Asks you' ? 'ask' : 'off');
      if (c) { at.set(c.id, { x: inner, y: my, s }); put(cx, my - CH / 2, CW, CH, live ? 'live' : c.state === 'Asks you' ? 'mine' : '', openCrew(c), `<span>${tile(c.p)}<b>${esc(pn(c.p) || 'No product')}</b></span><i>${esc(c.name)}</i><small>${c.state === 'Asks you' ? '<em>Waiting for you:</em> ' : ''}${esc(nowOf(c))}</small>`); }
      else put(cx, my - CH / 2, CW, CH, 'cloud', n.r.url ? `href="${esc(n.r.url)}" target="_blank" rel="noopener noreferrer"` : '', `<span>${tile(n.r.p)}<b>${esc(pn(n.r.p) || 'No product')}</b></span><small>In the cloud: ${esc(n.r.name)}</small>`);
      let ky = my - (n.kids.length * (HH + 6) - 6) / 2; for (const k of n.kids) { line(outer, my, s ? hx : hx + HW, ky + HH / 2, k.cloud ? 'cl' : 'on'); put(hx, ky, HW, HH, 'kid ' + (k.cloud ? 'cloud' : 'live'), k.url ? `href="${esc(k.url)}" target="_blank" rel="noopener noreferrer"` : '', `<b>${esc(k.name)}</b><small>${esc(k.sub)}</small>`); ky += HH + 6; }
      y += n.h + G; } });
  const pairs = new Map(); for (const t of crew.talks) { const k = [t.from, t.to].sort().join(' '); if (at.has(t.from) && at.has(t.to)) pairs.set(k, t); }
  for (const t of pairs.values()) { const a = at.get(t.from), b = at.get(t.to), da = a.s ? -1 : 1, db = b.s ? -1 : 1, far = a.s === b.s ? 34 + Math.abs(a.y - b.y) / 9 : 90; lines.push(`<path class="talk" d="M${a.x} ${a.y + 14}C${a.x + da * far} ${a.y + 14} ${b.x + db * far} ${b.y + 14} ${b.x} ${b.y + 14}"/>`); }
  const key = [['on', 'Working'], ['ask', 'Waiting for you'], ...(crew.runs.length ? [['cl', 'In the cloud, same product']] : []), ...(pairs.size ? [['talk', 'Wrote to each other']] : [])];
  return `<div class="gkey">${key.map(([c, t]) => `<span><svg width="30" height="8" aria-hidden="true"><path class="${c}" d="M0 4H30"/></svg>${t}</span>`).join('')}</div><div class="gwrap"><div class="graph" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" aria-hidden="true">${lines.join('')}</svg>${boxes.join('')}<div class="gn me" style="left:${W / 2 - YW / 2}px;top:${mid - 30}px;width:${YW}px;height:60px"><b>You</b></div></div></div>`;
}

// ---------- what is really running, looked up when the page is open
const lives = {};
async function readLive(id) { const x = lives[id] ||= {}; if (x.busy || x.at > Date.now() - 60_000) return; x.busy = true; try { const r = await fetch('/api/live?p=' + encodeURIComponent(id)); x.now = r.ok ? await r.json() : null; x.lost = !r.ok; } catch { x.lost = true; } x.busy = false; x.at = Date.now(); if (V.sec === 'system' && getSelection().isCollapsed && !document.activeElement?.dataset.draft) { const now = $('.panel.now'), p = scope()[0]; if (now && one() && p.id === id) now.outerHTML = running(p); } } // only this panel, so the diagram stays as it was
function running(p) {
  const L = p.live, go = launchBox(p.id, 'page'); if (!L.on.length && !L.off.length && !L.builds) return plans[p.id].x ? panel('Running now', go, { cls: 'now' }) : go; readLive(p.id); const x = lives[p.id], n = x.now, site = u => u.replace(/^https:\/\/|\/$/g, '');
  if (!n) return panel('Running now', go + `<p class="m">${x.lost ? 'Unknown. The check did not finish.' : x.at ? 'Unknown. This product lists builds, but it is not on GitHub.' : 'Checking...'}</p>`, { cls: 'now' });
  const row = (name, sub, state, tone) => `<div class="row"><span><b>${name}</b><p>${sub}</p></span><i><em class="pill ${tone}">${state}</em></i></div>`, tone = s => ({ Passed: 'ok', Failed: 'w', 'Needs you': 'w', Building: 'on' })[s] || '', b = n.build;
  return panel('Running now', go + (b ? row(`Latest build of ${esc(b.branch || 'the main version')}`, b.commit ? `${esc(b.text)}<br>${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${esc(b.commit)}</a>` : esc(b.commit)}${b.at ? ', ' + low(when(b.at)) : ''}${b.after ? `. ${many(b.after, 'newer change')} did not start a build` : ''}` : esc(b.why), b.state, tone(b.state)) : '')
    + n.sites.map(s => row(esc(site(s.url)), `${s.off ? 'Should stay off. ' : ''}${esc(s.why)}${s.commit ? `, running ${esc(s.commit)}` : ''}`, s.state, s.state === 'Unknown' ? '' : s.bad ? 'w' : s.good ? 'ok' : '')).join('')
    + n.branches.map(y => row(`Build of pull request ${y.n}`, `<button class="a" ${open('pr', p.id + '|' + y.n)}>${esc(y.title)}</button>${y.at ? `, ${low(when(y.at))}` : ''}`, y.state, tone(y.state))).join(''), { cls: 'now', note: `Checked ${low(when(n.at))}${x.lost ? '. The last try did not finish' : ''}` });
}

// ---------- putting a product online: what is not online yet, and the card that shows exactly what a press would launch
const plans = {}, GOING = ['starting', 'running', 'checking'], LSTATE = { starting: 'Starting', running: 'Launching', checking: 'Checking that it is online', online: 'Online', failed: 'Failed', ended: 'Finished, not confirmed' }, LTONE = { online: 'ok', failed: 'w', ended: 'w' };
let launching = '', launchErr = {}; const cardAt = {}, cardKey = (...x) => x.join('|'); // whose card is open, what went wrong on a press, and since when each card shows what it shows
const lastRun = id => D.launch.runs.findLast(r => r.p === id), wantsLaunch = id => D.launch.asks.filter(a => a.p === id).length;
async function readPlan(id, fresh) {
  const k = plans[id] ||= {}, r = lastRun(id), key = r ? r.id + r.state : ''; if (k.job) { await k.job; if (!fresh) return; } if (!fresh && k.key === key && k.at > Date.now() - 60_000) return; k.key = key;
  await (k.job = (async () => { try { const a = await fetch(`/api/launch?p=${encodeURIComponent(id)}${fresh ? '&fresh' : ''}`, { headers: { 'x-ade-token': D.token } }); if (!a.ok) throw 0; k.x = await a.json(); k.lost = false; } catch { k.lost = true; } k.at = Date.now(); k.job = null; })()); paintLaunch(id);
}
/** Only these boxes are drawn again, so the rest of the page stays as it was. */
function paintLaunch(id) { if (!getSelection().isCollapsed) return; for (const e of document.querySelectorAll('[data-plan]')) if (e.dataset.plan === id) { if (e.dataset.kind === 'page') (e.closest('.panel.now') || e).outerHTML = running(D.products.find(p => p.id === id)); else e.outerHTML = launchBox(id, e.dataset.kind, e.dataset.ref); } if (V.sec === 'system') { toc($('#toc'), $('#body')); here(); } }
/** kind: "line" on the Overview, "page" on System, "ask" for an agent's request, "act" for one the chief of staff prepared. */
function launchBox(id, kind, ref = '') {
  readPlan(id); const k = plans[id], x = k.x, r = lastRun(id), on = r && GOING.includes(r.state), card = kind === 'ask' || kind === 'act', box = h => `<div class="lbox ${h ? 'on-' + kind : ''}" data-plan="${esc(id)}" data-kind="${kind}" data-ref="${esc(ref)}">${h}</div>`;
  if (!x) return box(k.lost && card ? '<p class="warn">Unknown. The check did not finish.</p>' : card ? `<p class="m">${x === null ? 'This product has no launch command on its main branch.' : 'Checking what would go online...'}</p>${x === null ? launchNo(kind, ref) : ''}` : '');
  if (card || launching === id && !on) return box(launchCard(id, x, kind, ref));
  const say = x.state === 'Behind' ? x.count ? `${many(x.count, 'change')} ${x.count === 1 ? 'is' : 'are'} not online yet` : 'Only other parts of the repo changed since the version online' : x.state, sub = x.state === 'Unknown' ? esc(x.why) + '.' : x.state === 'Up to date' ? `${esc(x.commit.slice(0, 7))} ${esc(x.text)}` : '', full = kind === 'page';
  const ran = r && (on || r.state === 'failed' || r.state === 'ended') ? `<div class="ran"><span><b>${on ? '' : 'Last launch: '}${esc(r.commit.slice(0, 7))} ${esc(r.text)}</b><em class="pill ${LTONE[r.state] || 'on'}">${r.waiting ? 'Waiting for you' : LSTATE[r.state]}</em></span>${r.waiting ? `<p class="warn">It seems to be waiting for you: ${esc(r.waiting)}</p>` : r.note ? `<p class="${r.state === 'failed' ? 'w' : 'm'}">${esc(r.note)}</p>` : ''}${full && r.lines.length ? `<pre>${esc(r.lines.join('\n'))}</pre>` : ''}<p>${r.terminal && D.terms.some(t => t.t === r.terminal) ? `<button class="btn ${r.waiting ? 'main' : ''}" data-term="${esc(r.terminal)}">Open its terminal</button>` : ''}${full || on || !r.lines.length ? '' : '<button class="btn" data-go="system">See the last lines</button>'}</p></div>` : '';
  return box(`${on && !full ? '' : `<div class="lhead"><span><b class="${x.state === 'Up to date' ? 'ok' : x.state === 'Behind' ? 'w' : ''}">${say}</b>${sub ? `<small>${sub}</small>` : ''}</span>${x.how === 'merge' ? '<span class="m">Goes online when you merge</span>' : on || !x.how || x.state === 'Up to date' ? '' : `<button class="btn main" data-launch="${esc(id)}">Launch</button>`}</div>${full && x.state === 'Behind' && x.count ? changed(x) : ''}`}${ran}`);
}
const changed = x => `<ul>${x.changes.map(c => `<li>${esc(c.text)} <small>${esc(c.h)}</small></li>`).join('')}${x.count > x.changes.length ? `<li class="m">and ${x.count - x.changes.length} older</li>` : ''}</ul>`;
const launchNo = (kind, ref) => kind === 'act' ? `<button class="btn" data-drop="${esc(ref)}">Don't launch</button>` : kind === 'ask' ? `<button class="btn" data-launchno="${esc(ref)}">Dismiss</button>` : '<button class="btn" data-launchshut>Not now</button>';
function launchCard(id, x, kind, ref) {
  const seen = JSON.stringify({ repo: x.repo, commit: x.commit, command: x.command, dir: x.dir }), fact = (a, b) => `<div class="fact"><span class="m">${a}</span><span>${b}</span><span></span></div>`, at = cardKey(id, kind, ref), shows = seen + x.refuse; if (cardAt[at]?.shows !== shows) cardAt[at] = { shows, at: Date.now() };
  return `${x.commit ? `<h3>What goes online</h3>${fact('Repo', `${esc(x.repo)}${x.wasRepo ? `<br><b class="w">The last launch was from ${esc(x.wasRepo)}</b>` : ''}`)}${fact('Version', `${esc(x.text)}<br><a href="https://github.com/${esc(x.repo)}/commit/${esc(x.commit)}" target="_blank" rel="noopener noreferrer"><code>${esc(x.commit)}</code></a>`)}${fact('Changes', x.since ? `${x.online ? '' : 'Since the last launch from here:'}${x.count ? changed(x) : ' None in this product\'s own folder'}` : `Not known. ${esc(x.why)}.`)}${fact('Checks', { passed: 'Passed', failed: '<b class="w">Failed</b>', running: 'Still running', none: '<b class="w">Nothing has tested this version</b>' }[x.checks])}${x.command ? fact('Command', `<pre>${esc(x.command)}</pre><small>Runs in ${x.dir ? `${esc(x.dir)}, in ` : ''}a clean copy of this version</small>`) : ''}${x.was ? `<p class="warn">The command changed since the last launch. It was: <code>${esc(x.was)}</code></p>` : ''}` : ''}${launchErr[id] || x.refuse ? `<p class="warn">${esc(launchErr[id] || x.refuse)}</p>` : ''}<p>${x.state === 'Up to date' || x.how === 'merge' ? '' : `<button class="btn main" ${x.refuse ? 'disabled' : ''} data-launchgo="${esc(id)}" data-kind="${kind}" data-ref="${esc(ref)}" data-seen="${esc(seen)}">Launch it now</button>`}${launchNo(kind, ref)}</p>`;
}
async function launchNow(b, d) {
  const id = d.launchgo; if (Date.now() - cardAt[cardKey(id, d.kind, d.ref)].at < 700) return; /* neither a double press, nor a press on a card that just changed, may launch what was never read */ b.disabled = true; b.textContent = 'Starting...'; delete launchErr[id]; const seen = JSON.parse(d.seen);
  try { await (d.kind === 'act' ? post('/api/act', { id: d.ref, send: true, seen }) : post('/api/launch', { p: id, ask: d.ref, seen })); launching = ''; if (d.kind === 'ask') go({ sec: 'system', p: id, item: '', f: '' }); } catch (e) { launchErr[id] = e.message; }
  version = ''; await refresh(); await readPlan(id, true);
}
const launches = p => { const L = D.launch.runs.filter(r => r.p === p.id).toReversed().filter((r, i) => i || r.state === 'online'); return L.length ? panel('Launches', L.map(r => `<div class="row"><span><b>${esc(r.commit.slice(0, 7))} ${esc(r.text)}</b><p>${r.by === 'You' ? 'You' : `You, asked by ${esc(r.by[0].toLowerCase() + r.by.slice(1))}`}, ${low(when(r.at))}${r.note ? `. ${esc(r.note)}` : ''}</p></span><i><em class="pill ${LTONE[r.state] || ''}">${LSTATE[r.state]}</em></i></div>`).join('')) : ''; };
const shownAsking = new Set(); // a launch that waits opens its terminal once, without taking the keyboard, so nothing typed elsewhere can answer it
function showAsking() { for (const r of D.launch.runs) if (r.waiting && !term.open && !shownAsking.has(r.id)) { shownAsking.add(r.id); term.show(r.terminal, `Launch ${pn(r.p)}`, true); } }

// ---------- what each product uses outside, looked up only while System is open
const stock = {};
async function readStock() {
  const key = (one()?.id || '') + '|' + (D.edits.log.at(-1)?.id || ''); if (stock.busy || stock.key === key && stock.at > Date.now() - 60_000) return; Object.assign(stock, { busy: true, key });
  try { const r = await fetch('/api/inventory' + (one() ? '?p=' + encodeURIComponent(one().id) : ''), { headers: { 'x-ade-token': D.token } }); if (!r.ok) throw 0; for (const x of await r.json()) stock[x.p] = x; stock.lost = false; } catch { stock.lost = true; }
  Object.assign(stock, { busy: false, at: Date.now() }); if (['system', 'inventory'].includes(V.sec) && getSelection().isCollapsed && !document.activeElement?.dataset.draft) { const box = $('.stock'); if (box) box.outerHTML = inventory(); }
}
function inventory() {
  readStock(); const P = scope(), fact = f => `${esc(f.text)}${f.from || f.at ? `<small>${esc(f.from)}${f.from && f.at ? ', ' : ''}${f.at ? low(when(f.at)) : ''}</small>` : ''}`;
  const row = (p, r) => `<div class="inv"><b>${esc(r.service)}</b><span data-k="Account">${fact(r.account)}${r.accounts.length ? `<small>Signed in: ${r.accounts.map(a => `${esc(a.name)} (${esc(a.id)})`).join(', ')}</small>` : ''}</span><span data-k="Plan">${fact(r.plan)}</span><span data-k="Used for">${fact(r.purpose)}</span><i>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open</a>` : ''}${r.typed ? `<button class="a" data-edittool="remove_service" data-args="${esc(JSON.stringify({ product: p.id, service: r.service }))}">Remove</button>` : ''}</i></div>`;
  const head = '<div class="inv top"><b>Service</b><span>Account</span><span>Plan</span><span>Used for</span><i></i></div>', tell = p => `<p><button class="a" data-fill="${esc(`In ${p.name}, write down this outside service in the inventory: service, account name, plan, and what it is used for: `)}">Write down a service</button></p>`;
  return `<div class="stock">${P.map(p => { const x = stock[p.id]; return !one() && x && !x.rows.length ? '' : panel(one() ? 'Inventory' : esc(p.name), !x ? `<p class="m">${stock.lost ? 'Unknown. The lookup did not finish.' : 'Looking up...'}</p>` : (x.rows.length ? head + x.rows.map(r => row(p, r)).join('') : none('No outside service found in the code or written down.')) + tell(p), { note: x ? `Checked ${low(when(x.at))}` : '' }); }).join('')}</div>`;
}

const moving = () => { const L = sessions().filter(d => d.lead || d.on || D.drive.runs.some(r => r.sid === d.id && !['merged', 'closed'].includes(r.state))); return panel('Sessions', L.map(sessRow).join('') || none('None yet. Open a product to start one.')); };
const SID = () => V.item.startsWith('session:') ? V.item.slice(8) : '';
let editing = '', jump = '', picking = {};
const agentName = a => { const [h, m] = a.split('|'), t = D.drive.agents.find(x => x.id === h); return (t?.name || h) + (m ? ', ' + m : ''); };
const picker = (k, now, cloud = true) => { const [h, m = ''] = (picking[k] || now).split('|'), L = D.drive.agents.filter(t => cloud || t.id !== 'cloud'), t = L.find(x => x.id === h); return `<span class="pickers"><select data-pick="${esc(k)}" data-part="0" aria-label="Agent">${L.map(x => `<option value="${x.id}" ${x.id === h ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${t?.models.length ? `<select data-pick="${esc(k)}" data-part="1" aria-label="Model"><option value="">Its usual model</option>${t.models.map(x => `<option ${x === m ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}</span>`; };
// ---------- sessions: one for a product's strategy, one for each project. Each has its own lead, goal and limits.
const sess = id => D.drive.sessions.find(x => x.id === id), sessions = () => D.drive.sessions.filter(x => inside(x.p));
const leadChat = d => d.lead && D.chats.find(c => c.terminal === d.lead);
const sessRow = (d, bare) => { const what = esc(d.goal) || (d.strategy ? 'What it should become, and in what order' : 'No goal set'), c = leadChat(d), R = D.drive.runs.filter(r => r.sid === d.id), n = R.filter(r => NEEDS.includes(r.state)).length, w = R.filter(r => ['starting', 'working'].includes(r.state)).length; return `<button class="line sess ${V.item === 'session:' + d.id ? 'sel' : ''}" ${open('session', d.id)}><span>${bare === true ? what : `<b>${one() ? '' : esc(pn(d.p)) + ': '}${esc(d.name)}</b><small>${what}</small>`}</span><i class="${n || c?.state === 'Asks you' ? 'w' : w || c?.state === 'Working' ? 'on' : ''}">${n ? `${n} need${n === 1 ? 's' : ''} you` : c?.state === 'Asks you' ? 'Asks you' : w ? many(w, 'agent') + ' working' : c?.state === 'Working' ? 'Lead is working' : d.lead ? 'Lead is ready' : 'No lead yet'}</i></button>`; };
let adding = false;
function newProject(p) {
  if (!adding) return `<p><button class="btn" data-add="1">New project</button></p>`;
  const M = p.milestones.filter(m => m.cases.some(c => c.status !== 'verified'));
  return `<div class="edit" id="newproject"><label>Name<input data-draft="new:name" placeholder="Get it live online"></label><label>Goal<textarea data-draft="new:goal" rows="2" placeholder="What should be true when this is done?"></textarea></label>${M.length ? `<label>Milestone<select id="newms"><option value="">None</option>${M.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>` : ''}<button class="btn main" data-create>Create</button><button class="btn" data-add="">Cancel</button></div>`;
}
function session(d) {
  const p = D.products.find(x => x.id === d.p), c = leadChat(d), R = D.drive.runs.filter(r => r.sid === d.id).toReversed(), busy = R.some(r => ['starting', 'working', 'review'].includes(r.state)), C = D.chats.filter(x => x.p === d.p && !D.drive.sessions.some(y => y.lead && y.lead === x.terminal));
  const edit = (k, label, hint) => editing === d.id + k ? `<div class="edit"><label>${label}<textarea data-draft="${esc(d.id + k)}" rows="3" placeholder="${hint}">${esc(d[k])}</textarea></label><button class="btn main" data-save="${k}">Save</button><button class="btn" data-edit="">Cancel</button></div>` : `<div class="fact"><span class="m">${label}</span><span>${esc(d[k]) || `<span class="m">${hint}</span>`}</span><button class="a" data-edit="${esc(d.id + k)}">${d[k] ? 'Change' : 'Set'}</button></div>`;
  return `<h1>${esc(d.name)}</h1><h2>Lead</h2>${d.lead ? `${c ? `<p class="${c.state === 'Asks you' ? 'w' : c.state === 'Working' ? 'on' : 'm'}">${c.state}</p>${c.said ? md(c.said) + papers(c) : ''}` : `<pre class="screen" data-screen="${esc(d.lead)}">Reading...</pre>${keys(d.lead)}`}<p><button class="btn" data-brief>Tell it how to hand out work</button><button class="a" data-unlead>Remove as lead</button></p>`
    : `<p class="m">${d.strategy ? 'One agent you talk to about where this product goes: who it is for, future uses, and the order to build them. It does not touch current projects.' : 'One agent you talk to about this project. It plans the next steps and hands work to other agents.'}</p><div class="fact two"><span>${picker('lead:' + d.id, 'claude|opus', false)}</span><button class="btn main" data-newlead>Start a lead</button></div>${C.map(x => `<div class="fact two"><span>${esc(x.name)}<br><small class="m">Open chat</small></span><button class="btn" data-makelead="${esc(x.id)}">Use this one</button></div>`).join('')}`}
<h2>Direction</h2>${edit('goal', 'Goal', d.strategy ? 'What are you trying to work out?' : 'What should be true when this is done?')}
${d.strategy ? '' : `<div class="fact"><span class="m">Next step</span><span>${d.held ? `<b class="w">Waits for you:</b> ${esc(d.heldBy)}, ${esc(d.held.why)}${d.held.by === 'You' ? '' : ` <small>(asked by ${esc(d.held.by[0].toLowerCase() + d.held.by.slice(1))})</small>`}<br>` : ''}${esc(d.next) || `<span class="m">${d.lead ? 'The lead picks it' : 'Set a goal, and an agent will pick the first step'}</span>`}</span>${d.held ? `<button class="btn main" data-lift="${esc(d.heldBy)}" data-of="${esc(d.p)}">I checked it, allow</button>` : d.next && !d.lead ? `<button class="btn main" data-next ${busy ? 'disabled' : ''}>${busy ? 'One at a time' : 'Start it'}</button>` : '<span></span>'}</div>`}
<div class="fact"><span class="m">Keep going</span><span>${d.on ? d.lead ? 'On. The lead hands out work by itself, within your guardrails.' : `On. After each merge, an agent starts the next step, up to ${D.drive.stepsADay} a day.` : d.lead ? 'Off. Work the lead asks for waits for your OK.' : 'Off. Turn it on and agents take one step after another.'}</span><button class="switch" role="switch" aria-checked="${d.on}" aria-label="Keep going" data-on="${d.on ? '' : 1}"><i></i></button></div>
<div class="fact"><span class="m">Done by</span><span>${picker('agent:' + d.id, d.agent)}</span><span></span></div>${d.cannot ? `<p class="warn">${esc(d.cannot)}</p>` : ''}
${edit('limits', 'Guardrails', 'Add your own limits')}<ul class="always">${[...(d.strategy ? ['Changes only plans and documents, never the app'] : []), ...D.drive.limits].map(l => `<li>${esc(l)}</li>`).join('')}</ul>
${R.length ? `<h2>Work</h2>${R.slice(0, 12).map(runRow).join('')}` : ''}${d.strategy || d.id.endsWith('#main') ? '' : '<p><br><button class="a" data-endproject>End this project</button></p>'}`;
}
const scope = () => D.products.filter(p => inside(p.id));

// ---------- pages
function card(p) {
  const busy = D.chats.filter(c => c.p === p.id && c.state === 'Working'), n = asks(D.chats.filter(c => c.p === p.id)).length + D.drive.runs.filter(r => r.p === p.id && NEEDS.includes(r.state)).length + wantsLaunch(p.id);
  const o = D.outcomes.find(x => x.p === p.id && x.text), c = p.commits[0], x = cover(p), at = `data-go="today" data-p="${esc(p.id)}"`;
  return `<button class="card" ${at}><span class="pic">${x ? `<img loading="lazy" alt="" src="${src(p.id, x.file)}">` : `<em>${esc(p.name[0].toUpperCase())}</em>`}</span><span class="in"><span class="nm"><b>${esc(p.name)}</b><i class="${n ? 'w' : busy.length ? 'on' : ''}">${n ? 'Needs you' : busy.length || D.drive.runs.some(r => r.p === p.id && ['starting', 'working'].includes(r.state)) ? 'Working' : day(p.last)}</i></span><span class="clip m">${esc(o && (!c || o.at >= c.at - 36e5) ? o.text : c?.text || 'Nothing in 30 days')}</span></span></button>`;
}
// What is in this product's folder and its other copies, and whether any of it could be lost. The person does not work with branches, so none are named.
const COPY = { unsaved: ['Not saved', 'w'], local: ['Only on this Mac', 'w'], unread: ['Not known', 'w'], waiting: ['Waiting to merge', ''], saved: ['Saved', ''] };
function copies(p) {
  const W = p.work, on = p.repo ? 'GitHub' : 'its online copy', title = 'Work on this Mac'; if (!W) return panel(title, none(W === null ? 'This could not be read, so some work here may not be saved.' : 'Reading...'));
  const only = x => `${many(x.only, 'commit')} only on this Mac`, say = x => ({ unsaved: () => `${many(x.files, 'file')} changed and not committed${x.only ? `, and ${only(x)}` : ''}.${x.at ? ` Last commit ${low(day(x.at))}${sameDay(x.at, D.now) ? ' at ' + when(x.at) : ''}.` : ''}`, local: () => `${only(x)}.${x.unsure ? ' GitHub could not be asked if they were merged.' : ''}`, unread: () => 'This could not be read, so it may hold work that is not saved.',
    waiting: () => `Pull request ${x.pr}`, saved: () => x.absent ? 'Saved on another online copy, not on GitHub.' : `Saved on ${on}${x.unsure ? '. GitHub could not be asked about a pull request.' : p.repo ? ', with no open pull request.' : '.'}` })[x.state]();
  const line = x => { const [t, tone] = COPY[x.state], [tag, at] = x.state !== 'waiting' ? ['div', ''] : p.prs.some(y => y.n === x.pr) ? ['button', open('pr', p.id + '|' + x.pr)] : ['a', `href="${esc(/^https:\/\/github\.com\//.test(x.url) ? x.url : '#')}" target="_blank" rel="noreferrer"`]; // an old one is not listed in the app
    return `<${tag} class="row" ${at}><span><b>${esc(x.title) || 'No commits yet'}</b><p>${say(x)}</p>${tone ? `<small>${x.main ? 'Main folder, ' : ''}${esc(x.dir)}</small>` : ''}</span><i class="${tone}">${t}</i></${tag}>`; };
  const risk = W.gone || W.lines.some(x => COPY[x.state][1]), plain = t => `<div class="row"><span>${t}</span></div>`;
  return panel(title, (risk ? '' : plain(`Everything ${p.sub ? 'in this product\'s part of the main folder' : 'here'} is saved on ${on}.`)) + W.lines.map(line).join('') + (W.gone ? plain(`${many(W.gone, 'copy', 'copies')} whose ${W.gone === 1 ? 'folder is' : 'folders are'} gone. Commits made there are not known to be on ${on}.`) : '') + (W.done ? plain(W.done === 1 ? '1 finished copy. Its work is merged and nothing in it is unsaved.' : `${W.done} finished copies. Their work is merged and nothing in them is unsaved.`) : '') + (p.sub ? `<p class="m">Other copies of the repo are shared with other products and were not checked.</p>` : ''));
}
// Any agent on this Mac can use the ADE's tools. This shows what they did.
const agents = () => {
  const by = e => { const c = e.chat && D.chats.find(x => x.id === e.chat); return c ? `<button class="a" ${open('chat', c.id)}>${esc(c.name)}</button>` : esc(e.name); };
  const A = D.access.log.filter(e => !V.p || inside(e.p)).reverse(), did = L => L.map(e => `<div class="line"><span>${esc(e.text.replace(/ \([\w#-]+\)(?=\.)/, ''))}<small>${by(e)}</small></span><i>${when(e.at)}</i></div>`).join(''), E = A.filter(e => !e.no).slice(0, 20), R = A.filter(e => e.no).slice(0, 5);
  return panel('What your agents did here', (did(E) || none('Nothing yet. Any of your agents on this Mac can use the ADE.')) + (R.length ? `<h3>Did not work</h3>${did(R)}` : ''));
};
const PAGE = {
  needs: decision, agents: crewPage,
  today() {
    if (!one()) {
      const P = scope(), live = P.filter(p => !quiet(p)), rest = P.filter(quiet), T = mine(D.topics);
      return `${needs()}${threadPanel()}${moving(live)}<h2 class="over">Active products</h2><div class="cards">${live.map(card).join('')}</div>${panel('Recently talked about', D.hasPast ? T.slice(0, 5).map(t => line1(open('topic', t.id), esc(t.name), esc(pn(t.p)))).join('') : none('Past chats are not connected. Set topicsDb in the settings file.'), { to: 'knowledge', all: `All ${T.length}` })}${rest.length ? panel('Quiet for a week or more', rest.map(p => line1(`data-go="today" data-p="${esc(p.id)}"`, esc(p.name), day(p.last))).join('')) : ''}`;
    }
    const p = scope()[0], m = current(p), x = cover(p), dec = mine(decided().L).filter(x => yours(x) && stillHolds(x)), chats = D.chats.filter(c => inside(c.p) || inside(D.inbox.about[c.id] || c.p)).filter(c => c.state !== 'Asks you'), T = mine(D.topics), left = m ? m.cases.filter(c => !done(c)) : [];
    const now = [...chats.sort((a, b) => ORDER[a.state] - ORDER[b.state]).map(c => line1(open('chat', c.id), `<b>${esc(c.name)}</b><small>${esc(gist(c))}</small>`, c.state === 'Working' ? 'Working' : 'Open chat', TONE[c.state])), ...p.prs.map(y => line1(open('pr', p.id + '|' + y.n), esc(y.title), y.checks === 'Checks failed' ? 'Checks failed' : 'Pull request', y.checks === 'Checks failed' ? 'w' : ''))];
    return `<div class="hero ${x ? '' : 'bare'}">${x ? shot(p, x, 'data-go="product" aria-label="See its pictures"') : ''}<div><h1>${esc(p.name)}</h1><p>${esc(p.about) || 'This repo has no short description yet.'}</p></div></div>
${launchBox(p.id, 'line')}
${needs()}
${threadPanel()}
${panel('Sessions', `<div class="sessions">${sessions().map(sessRow).join('')}</div>` + newProject(p), { note: 'Who you talk to about this product' })}
${panel('Going on now', now.slice(0, 4).join('') || none('Nothing is running.'), { to: 'work', all: now.length > 4 ? `All ${now.length}` : 'Go to Work' })}
${p.commits.length ? panel('What changed', p.commits.slice(0, 6).map(c => `<div class="line"><span>${esc(c.text)}</span><i>${when(c.at)}</i></div>`).join(''), { note: (n => n ? `${many(n, 'change')} in the last day` : `Last one ${low(day(p.last))}`)(p.commits.filter(c => c.at > D.now - 864e5).length), to: 'history', all: 'History' }) : ''}
${m ? panel('Current milestone', `<div class="goal"><b>${esc(m.name)}</b>${bar(m)}<small>${m.cases.length - left.length} of ${m.cases.length} checked</small></div>${left.slice(0, 4).map(c => line1(open('case', p.id + '|' + c.id), esc(c.title), STATUS[c.status] || 'Planned', c.status === 'building' ? 'on' : '')).join('')}`, { to: 'work', all: `All ${p.milestones.length} milestones` }) : ''}
${dec.length ? panel('What you decided last', dec.slice(0, 3).map(x => line1(`data-item="${esc(x.item)}"`, inline(x.say), day(x.at))).join(''), { to: 'decisions', all: 'All decisions' }) : ''}
${T.length ? panel('Recently talked about', T.slice(0, 3).map(t => line1(open('topic', t.id), esc(t.name), day(t.at))).join(''), { to: 'knowledge', all: `All ${T.length}` }) : ''}`;
  },
  direction() {
    const p = one(), top = panel('Strategy', sessions().filter(d => d.strategy && (one() || d.lead || d.goal)).map(d => sessRow(d, !!one())).join('') || none('No strategy session yet. Open a product to start one.'));
    // What the repo itself says, a part at a time
    const said = !p ? '' : (p.missing || []).map(f => `<p class="warn">product.yaml points at ${esc(f)}, which is not there.</p>`).join('') + (p.direction ? p.direction.parts.map(s => panel(esc(s.title || 'In short'), md(s.text))).join('') : panel('Direction', none('Nothing is written in this repo yet. Add product/direction.md, or point product/product.yaml at a file it already has.')));
    return top + said;
  },
  decisions() {
    const [view, q] = decView(), U = scope().filter(p => p.unread);
    return `<div class="decbar">${chips([['all', 'All'], ['use', 'By use case'], ['session', 'By session']].map(([k, t]) => [esc(k + (q ? '|' + encodeURIComponent(q) : '')), t]), esc(view + (q ? '|' + encodeURIComponent(q) : '')))}<input id="decq" type="search" aria-label="Filter decisions" placeholder="Type to filter" value="${esc(q)}"></div>${scope().flatMap(p => (p.lost || []).map(f => `<p class="warn">The decisions of ${esc(p.name)} should be in ${esc(f)}, which is not there or cannot be read.</p>`)).join('')}${U.map(p => `<p class="warn">${many(p.unread, 'older decision')} of ${esc(p.name)} ${p.unread === 1 ? 'is' : 'are'} not shown.</p>`).join('')}<div id="decs">${decList()}</div>`;
  },
  work() {
    const P = scope(), prs = P.flatMap(p => p.prs.map(x => [p, x])), C = mine(D.chats).filter(c => c.state !== 'Asks you'), all = !V.p;
    const going = P.filter(current).sort((a, b) => b.last - a.last), E = D.edits.log.slice(-5).reverse(), changed = P.flatMap(p => p.commits.map(c => ({ ...c, p }))).sort((a, b) => b.at - a.at).filter((c, i, L) => L.findIndex(x => x.text === c.text && x.p === c.p) === i).slice(0, 8);
    const at = p => { const m = current(p); return `<button class="line" data-go="work" data-p="${esc(p.id)}" data-to="Milestones"><span class="goal"><b>${esc(p.name)}: ${esc(m.name)}</b>${bar(m)}</span><i>${m.cases.filter(built).length} of ${m.cases.length} built, ${m.cases.filter(done).length} checked</i></button>`; };
    return `${needs()}${panel(one() ? 'Projects' : 'Projects and strategy', sessions().filter(d => one() ? !d.strategy : d.lead || d.on || d.goal).map(sessRow).join('') + (one() ? newProject(one()) : '') || none('No project yet. Open a product to start one.'))}${runs().length ? panel('Agent work', runs().slice(0, 12).map(runRow).join('')) : ''}${(L => L && panel('If the ADE merged by itself', L, { note: 'Shown only. Nothing merges without you' }))(reviewRows())}${panel('Other open chats', chatsNow(C))}${panel('Pull requests', prs.map(([p, x]) => prRow(p, x)).join('') || none('None are open.'))}`
      + (one() ? panel('Milestones', one().milestones.length ? milestones(one()) : none('This repo has no milestones file.')) : going.length ? panel('Milestones', going.map(at).join('')) : '')
      + (all ? panel('What changed lately', changed.map(c => `<button class="line" data-go="history" data-p="${esc(c.p.id)}"><span>${esc(c.text)}<small>${esc(c.p.name)}</small></span><i>${when(c.at)}</i></button>`).join('') || none('Nothing in 30 days.')) + (E.length ? panel('Changes to steps and decisions', E.map(changeRow).join('')) : '') + (D.access.log.length ? agents() : '') : '');
  },
  product() {
    if (!one()) return `<div class="maps">${scope().map(p => { const A = areas(p); return `<button class="panel" data-go="product" data-p="${esc(p.id)}"><h2>${esc(p.name)}${A?.draft ? '<small>Draft map</small>' : ''}</h2><p class="m">${esc(p.about.length > 120 ? p.about.slice(0, 120).replace(/\s\S*$/, '...') : p.about)}</p>${A ? A.L.map(a => { const n = a.F.filter(f => f.on === 0).length; return `<span class="ar"><span>${esc(a.name)}</span><i>${n ? `${n} of ${a.F.length} work` : 'Not working yet'}</i></span>`; }).join('') : '<p class="m">No map yet</p>'}</button>`; }).join('')}</div>`;
    const p = one(), A = areas(p), pics = p.pictures.filter(x => x.kind !== 1), all = V.f === 'screens';
    if (all) return `<p><button class="a" data-f="">Back to the map</button></p><h2>Screens</h2><div class="grid">${pics.map(x => `<div>${shot(p, x, open('picture', p.id + '|' + x.file))}<small>${esc(x.name)}, ${x.at ? day(x.at) : 'no date'}</small></div>`).join('')}</div>`;
    const card = f => f.id ? `<div class="ft c${f.on}"><button ${open('case', p.id + '|' + f.id)}>${esc(f.title)}${f.checked ? '<small>Checked</small>' : ''}</button><small>${planOf(p, f.c)}</small></div>` : `<div class="ft c${f.on}">${esc(f.title)}</div>`;
    return panel('Product map', A ? `${A.draft ? `<p class="warn">Drafted from this product's documents, because it has no feature list yet. <button class="a" data-say="Prepare a task to write this product's feature list in its repo, starting from the drafted map you can see in the ADE.">Have an agent write one</button></p>` : ''}<p class="key">${['Works today', 'Being built', 'Planned'].map((t, n) => `<span class="c${n}"><i></i>${t} <b>${A.L.flatMap(a => a.F).filter(f => f.on === n).length}</b></span>`).join('')}</p><div class="map">${A.L.map(a => `<section><h3>${esc(a.name)}</h3>${a.F.toSorted((x, y) => x.on - y.on).map(card).join('')}</section>`).join('')}</div>` : none('No feature list or documents to make a map from yet.')) + diagrams('product')
      + (pics.length ? panel('Screens', `<div class="strip">${pics.slice(0, 4).map(x => shot(p, x, open('picture', p.id + '|' + x.file))).join('')}</div>${pics.length > 4 ? `<p><button class="a" data-f="screens">All ${pics.length}</button></p>` : ''}`) : '');
  },
  system() {
    const now = one() && running(scope()[0]);
    return diagrams('system') + (now || '') + (one() ? launches(one()) : '') + inventory() + (one() ? copies(one()) : '') + agents();
  },
  inventory,
  knowledge() {
    const sorted = id => D.digest['know:' + id]?.subjects;
    if (!one()) {
      const dec = V.p ? [] : decided().L.filter(x => yours(x) && stillHolds(x));
      const L = [...scope().map(p => [p.id, p.name]), ...Object.entries(D.companies).filter(([id]) => !V.p || V.p === id).map(([id, n]) => [id, n + ' as a company']), ...(V.p ? [] : [['', 'Not about one product']])].filter(([id]) => sorted(id) || D.topics.some(t => t.p === id));
      const taught = !V.p && D.inbox.notes.length ? panel('What it learned about your priorities', D.inbox.notes.toReversed().map(n => `<div class="line"><span>${esc(n.text)}<small>${day(n.at)}</small></span><button class="a" data-forget="${n.id}">Remove</button></div>`).join('')) : '';
      return taught + (dec.length ? panel('What you decided', dec.slice(0, 6).map(x => line1(`data-item="${esc(x.item)}"`, `${inline(x.say)}<small>${esc(pn(x.p) || 'No product')}</small>`, day(x.at))).join(''), { to: 'decisions', all: 'All decisions' }) : '') + (L.map(([id, n]) => panel(esc(n), sorted(id)?.map(s => `<button class="line" ${id && pn(id) && D.products.some(p => p.id === id) ? `data-go="knowledge" data-p="${esc(id)}" data-to="${esc(s.name)}"` : open('subject', id + '|' + s.name)}><span><b>${esc(s.name)}</b><small>${esc(s.know)}</small></span><i>${s.topics.length}</i></button>`).join('') || none('Being sorted into subjects.'))).join('') || none('No past chats found.'));
    }
    const S = sorted(V.p), T = mine(D.topics), old = new Set(S?.flatMap(s => s.topics)), fresh = S ? T.filter(t => !old.has(t.id)) : [];
    if (!T.length) return none('Nothing learned here yet. This fills in as you work on it in chats.');
    if (!S) return `<p class="warn">Being sorted into subjects. This takes a minute or two.</p>${T.slice(0, 20).map(topicRow).join('')}`;
    return (fresh.length ? panel('New, not sorted yet', fresh.map(topicRow).join('')) : '') + S.map(s => panel(esc(s.name), subject(s))).join('');
  },
  history() {
    const L = scope().flatMap(p => p.commits.map(c => ({ ...c, p: p.id }))).sort((a, b) => b.at - a.at);
    const E = D.edits.log.slice(-12).reverse();
    return `${!one() && E.length ? panel('Changes to steps and decisions', E.map(changeRow).join('')) : ''}<p class="lead m">Everything committed in the last 30 days, up to 150 for each product.</p>${L.length ? paged(L, c => `<div class="row"><span>${esc(c.text)}</span><i>${one() ? '' : esc(pn(c.p)) + ' &nbsp; '}${new Date(c.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}</i></div>`) : none('Nothing in 30 days.')}`;
  },
};

// ---------- the item beside the page
const resume = (id, name) => { const c = D.chats.find(x => x.id === id); return c ? `<p><button class="a" ${open('chat', id)}>Open the chat this came from</button></p>` : `<p class="m">From the chat "${esc(name)}".</p><button class="btn" data-copy="claude --resume ${esc(id)}">Copy the command to continue it</button>`; };
const ACT = { waiting: '', sending: 'Sending...', sent: 'Sent', dropped: 'Not sent', failed: 'Not sent' };
const action = a => a.kind === 'launch' ? `<div class="act ${a.state}"><b>Launch ${esc(a.title)}</b>${a.state === 'failed' ? `<p class="w">${esc(a.result)}</p>` : ''}${['waiting', 'failed'].includes(a.state) ? launchBox(a.product, 'act', a.id) : a.state === 'sent' ? launchBox(a.product, 'line') : `<p class="m">${a.state === 'sending' ? 'Starting...' : 'Not launched'}</p>`}</div>` : `<div class="act ${a.state}"><b>${{ reply: 'Reply to', work: 'New work in', goal: 'New goal for' }[a.kind]} ${esc(a.title)}</b>${['waiting', 'failed'].includes(a.state) ? `<textarea data-draft="${esc(a.id)}" aria-label="What will be sent" rows="${Math.min(12, 2 + Math.ceil(a.text.length / 52))}">${esc(a.text)}</textarea>` : `<p class="said">${esc(a.text)}</p>`}${a.result ? `<p class="${a.state === 'failed' ? 'w' : 'm'}">${esc(a.result).replace(/https:\/\/claude\.ai\/code\/[\w]+/, u => `<a href="${u}" target="_blank" rel="noreferrer">Open it</a>`)}</p>` : ACT[a.state] ? `<p class="m">${ACT[a.state]}</p>` : ''}${['waiting', 'failed'].includes(a.state) ? `<button class="btn main" data-act="${esc(a.id)}">${a.state === 'failed' ? 'Try again' : 'Send'}</button><button class="btn" data-drop="${esc(a.id)}">Don't send</button>` : ''}</div>`;
const keys = id => `<p class="keys"><span class="m">Answer a question on its screen:</span>${[['up', 'Up'], ['down', 'Down'], ['enter', 'Enter'], ['esc', 'Esc']].map(([k, t]) => `<button class="btn" data-key="${k}" data-id="${esc(id)}">${t}</button>`).join('')}</p>`;
const chiefTurn = m => `<p class="said you">${esc(m.ask)}</p>${m.about ? `<small>About ${esc(m.about)}</small>` : ''}${m.busy ? `<p class="on">${esc(m.step)}...</p>` : m.failed ? `<p class="w">${esc(m.text)}</p>` : md(m.text)}${changes(m.changes)}${traceBtn(m.trace)}${(m.actions || []).map(id => action(D.chief.actions.find(a => a.id === id))).join('')}`;
// The pieces an agent built a step from. Only the ADE draws them; an agent never sends HTML.
const isAsk = b => ['checklist', 'choice', 'answer'].includes(b.type), blockShot = (f, alt) => `<img class="stepshot" alt="${esc(alt || f.name)}" src="/step-file?f=${f.as}">`;
const drawBlocks = (g, s) => Array.isArray(s.blocks) ? s.blocks.map((b, k) => { const v = s.values?.[k], at = `data-id="${g.id}"`, key = `${s.id}:${k}`; return `<div class="blk">${{
  text: () => md(b.text), status: () => `<p class="stat ${b.state}">${rich(b.text)}</p>`, command: () => `<div class="cmd"><code>${esc(b.text)}</code><button class="btn" data-copy="${esc(b.text)}">Copy</button></div>`,
  picture: () => blockShot(b.file, b.label) + (b.label ? `<p class="m">${esc(b.label)}</p>` : ''), compare: () => `<div class="ba"><figure><figcaption>Before</figcaption>${blockShot(b.before, 'Before')}</figure><figure><figcaption>After</figcaption>${blockShot(b.after, 'After')}</figure></div>`,
  qr: () => `<figure class="qr"><img alt="QR code" src="/qr?g=${g.id}&s=${s.id}&n=${k}&b"><figcaption><b>${esc(b.label || 'Open on your phone')}</b>Scan it with your phone's camera.${s.private ? '<br>It holds a one-time code. It is deleted when this step is done.' : `<br><a href="${esc(b.url)}" target="_blank" rel="noreferrer">${esc(b.url)}</a>`}</figcaption></figure>`,
  link: () => `<a class="btn" href="${esc(b.url)}" target="_blank" rel="noreferrer">${esc(b.label)}</a>`,
  checklist: () => `${b.question ? `<h3>${esc(b.question)}</h3>` : ''}<div class="ticks">${b.items.map((x, i) => `<button role="checkbox" aria-checked="${v?.[i] === true}" ${at} data-check="${key}:${i}"><i>${v?.[i] ? '✓' : ''}</i><span>${inline(x)}</span></button>`).join('')}</div>`,
  choice: () => `<h3>${esc(b.question)}${b.optional ? ' <small>Optional</small>' : ''}</h3><div class="picks" role="radiogroup">${b.options.map((x, i) => `<button role="radio" aria-checked="${v === i}" ${at} data-pick="${key}:${i}">${inline(x)}${b.recommended === i ? REC : ''}</button>`).join('')}</div>`,
  answer: () => `<label><h3>${esc(b.question)}${b.optional ? ' <small>Optional</small>' : ''}</h3><textarea rows="3" ${at} data-value="${key}" data-draft="v${key}" placeholder="${b.example ? 'Such as: ' + esc(b.example) : ''}">${esc(v || '')}</textarea></label>`,
}[b.type]()}</div>`; }).join('') : '';
// What happened behind an answer. The record is read when it is opened.
const traces = {}, traceBtn = id => id ? `<p><button class="a small" ${open('trace', id)}>What happened</button></p>` : '';
const TOOL = { propose_launch: 'Prepared a launch for you to check', WebSearch: 'Searched the web', WebFetch: 'Read a web page', briefing: 'Looked across every product', read_product: 'Read about a product', read_chat: 'Read a chat', find: 'Searched past chats', decisions: 'Read what was decided', read_past: 'Read a past chat', write_message: 'Wrote a message for you to send', propose_reply: 'Wrote a reply for you to check', propose_work: 'Wrote a task for you to check', propose_goal: 'Wrote a goal for you to check', change_step: 'Changed a step', add_step: 'Added a step', remove_step: 'Removed a step', save_for_later: 'Saved something for later', bring_back: 'Brought something back', change_decision: 'Changed a decision', add_decision: 'Recorded a decision', ToolSearch: 'Looked up how to use a tool' };
const secs = ms => ms < 950 ? 'under a second' : `${Math.round(ms / 1000)} s`;
async function readTrace(id) { if (traces[id]) return; traces[id] = 'reading'; const r = await fetch('/api/trace?id=' + encodeURIComponent(id)).catch(() => null); traces[id] = r?.ok ? await r.json() : 'gone'; draw(); }
// ---------- threads. Each is one small conversation about one thing, kept off the page of the thing itself.
// Its ID says where it lives: s:checklist|step|thread for the helper of a step, or c:thread for the chief of staff.
const sayStep = (g, s, q, k) => `<p class="you">${esc(q.q)}</p>${q.busy ? '<p class="busy">Working on it</p>' : md(q.a)}${changes(q.changes)}${traceBtn(q.trace)}${q.message ? q.sent ? `<div class="act"><b>Sent to the agent</b><p class="said">${esc(q.message)}</p></div>` : `<div class="act waiting"><b>Message to the agent</b><textarea rows="4" data-draft="${s.id}:m${k}" aria-label="Message to the agent">${esc(q.message)}</textarea><button class="btn main" data-id="${g.id}" data-n="${s.id}" data-sendstep="${k}">Send it</button></div>` : ''}`;
const chiefThread = m => m.t, group = (L, by) => { const M = new Map(); for (const x of L) { const k = by(x); M.has(k) ? M.get(k).push(x) : M.set(k, [x]); } return [...M]; };
const ofItem = item => { if (!item) return ''; const [k, id] = [item.slice(0, item.indexOf(':')), item.slice(item.indexOf(':') + 1)]; return k === 'guide' ? D.guides.find(g => g.id === id)?.p : ['chat', 'past'].includes(k) ? (D.chats.find(c => c.id === id.split('|')[0]) || D.topics.find(t => t.chat === id.split('|')[0]))?.p : k === 'run' ? D.drive.runs.find(x => x.id === id)?.p : k === 'session' ? sess(id)?.p : id.includes('|') ? id.slice(0, id.indexOf('|')) : [...D.topics, ...D.decisions].find(x => x.id === id)?.p; };
function threads() {
  return [...D.guides.flatMap(g => g.steps.flatMap(s => group(s.asks, q => q.t || '').map(([t, L]) => ({ id: `s:${g.id}|${s.id}|${t}`, item: 'guide:' + g.id, step: s.id, p: g.p, title: L[0].q, about: s.title, n: L.length, at: L.at(-1).at, busy: L.at(-1).busy, send: L.some(q => q.message && !q.sent) })))),
    ...group(D.chief.messages.filter(chiefThread), chiefThread).map(([t, L]) => ({ id: 'c:' + t, item: L[0].item, p: ofItem(L[0].item) || '', title: L[0].ask, about: L[0].about, n: L.length, at: L.at(-1).at, busy: L.at(-1).busy, send: L.some(m => (m.actions || []).some(id => D.chief.actions.find(a => a.id === id)?.state === 'waiting')) }))].sort((a, b) => b.at - a.at);
}
const named = t => { const s = t.title.replace(/\s+/g, ' ').trim(); return esc(s.length > 70 ? s.slice(0, 68).trimEnd() + '…' : s); }, how = t => t.busy ? 'Answering' : t.send ? 'Message to send' : many(t.n, 'reply', 'replies');
/** The threads about a thing, as small buttons that open them. */
const chipsOf = (L, start, key = '') => `<div class="threads">${L.map(t => `<button ${open('thread', t.id)}><b>${named(t)}</b><i class="${t.busy ? 'on' : t.send ? 'w' : ''}">${how(t)}</i></button>`).join('')}${start ? `<button class="new" ${open('thread', start)}>+ Ask about this${key}</button>` : ''}</div>`;
const chiefChips = item => chipsOf(threads().filter(t => t.id.startsWith('c:') && t.item === item), 'new:c:' + item, ' <kbd>A</kbd>');
const threadPanel = () => { const L = threads().filter(t => inside(t.p)); return L.length ? panel('Threads', L.slice(0, 6).map(t => line1(open('thread', t.id), `<b>${named(t)}</b><small>${!V.p && t.p ? esc(pn(t.p)) + ', ' : ''}${esc(t.about)}</small>`, t.busy || t.send ? how(t) : when(t.at), t.send ? 'w' : t.busy ? 'on' : '')).join('') + (L.length > 6 ? `<p class="m">${many(L.length - 6, 'older one')} can be found with ⌘K.</p>` : '')) : ''; };
const stepThreads = (g, s, quiet) => { const L = threads().filter(t => t.item === 'guide:' + g.id && t.step === s.id); return quiet && !L.length ? '' : chipsOf(L, quiet ? '' : `new:s:${g.id}|${s.id}`); };
let nextThread = crypto.randomUUID().slice(0, 8); // the name the next new thread will get
/** What a thing is called, read from the thing itself. */
function thingName(item) { const n = item?.indexOf(':'), it = n > 0 && ITEM[item.slice(0, n)]?.(item.slice(n + 1)); if (!it) return ''; const box = document.createElement('template'); box.innerHTML = it[1]; const h = box.content.querySelector('h1')?.textContent.trim(); return h ? `${it[0]}: ${h}` : it[0]; }
/** Take a thread's ID apart: who answers, what it is about, and its messages. */
function threadAt(id) {
  const fresh = id.startsWith('new:'), at = fresh ? id.slice(4) : id;
  if (at.startsWith('s:')) { const [gid, sid, t = ''] = at.slice(2).split('|'), g = D.guides.find(x => x.id === gid), s = g?.steps.find(x => x.id === sid); return s && { fresh, step: s, g, t: fresh ? nextThread : t, item: 'guide:' + gid, p: g.p, L: fresh ? [] : s.asks.map((q, k) => ({ q, k })).filter(x => (x.q.t || '') === t), about: s.title, to: 'Step helper' }; }
  const t = at.slice(2), L = fresh ? [] : D.chief.messages.filter(m => chiefThread(m) === t), item = fresh ? t : L[0]?.item; return (fresh || L.length) && { fresh, t: fresh ? nextThread : t, item, p: ofItem(item) || '', L, about: fresh ? thingName(item) : L[0].about || thingName(item), to: 'Chief of staff' };
}
function threadNav(id) {
  const x = threadAt(id); if (!x) return ''; const A = threads(), here = A.filter(t => t.item === x.item && (t.step || '') === (x.step?.id || '')), rest = A.filter(t => t.item === x.item && !here.includes(t)), else1 = A.filter(t => x.p && t.p === x.p && t.item !== x.item).slice(0, 6), C = x.p ? D.chats.filter(c => c.p === x.p && 'chat:' + c.id !== x.item).slice(0, 5) : [];
  const b = t => `<button ${open('thread', t.id)} ${t.id === id ? 'aria-current="true"' : ''}><span>${named(t)}</span><small>${t.busy || t.send ? how(t) : when(t.at)}</small></button>`, part = (name, L) => L.length ? `<h3>${name}</h3>${L.join('')}` : '', start = 'new:' + (x.step ? `s:${x.g.id}|${x.step.id}` : 'c:' + x.item);
  return part(x.step ? 'This step' : x.item ? 'About this' : 'Not about one thing', [...here.map(b), `<button class="new" ${open('thread', start)} ${id === start ? 'aria-current="true"' : ''}><span>+ New thread</span></button>`]) + part(x.step ? 'The rest of this checklist' : 'More about this', rest.map(b)) + part(`Elsewhere in ${esc(pn(x.p))}`, [...else1.map(b), ...C.map(c => `<button ${open('chat', c.id)}><span>${esc(c.name)}</span><small>${c.state === 'Asks you' ? 'Waiting for you' : c.state === 'Working' ? 'Working now' : 'Open chat'}</small></button>`)]);
}
/** The page on screen as a thing a thread can be about, or '' where the main conversation is the right place. */
const plainUrl = f => { try { return decodeURIComponent(f); } catch { return f; } };
const viewItem = () => { const x = V.sec === 'system' && !V.f && shown('system'); return V.sec === 'today' && !V.p ? '' : `view:${V.p}|${V.sec}|${x ? encodeURIComponent(x.p + '|' + x.file) : V.sec === 'decisions' ? V.f.split('|')[0] : V.f}`; }; // the words typed on the Decisions page are not part of what is asked about
const pageThreads = item => { const at = item.split('|').slice(0, 2).join('|'); return threads().filter(t => t.id.startsWith('c:') && (item.startsWith('view:') ? t.item?.split('|').slice(0, 2).join('|') === at : t.item === item)); };
const threadBar = id => { const t = id.startsWith('c:') && id.slice(2), done = t && D.chief.closed[t]; return `<button class="btn" ${open('map', mapOf(threadAt(id)?.p, 30, 't:' + id))}>See what it connects to</button>${t ? `<button class="btn" data-closethread="${esc(t)}" data-done="${done ? '' : 1}">${done ? 'Reopen' : 'Mark done'}</button>` : ''}`; };
const askBar = item => { const all = pageThreads(item), L = [...all.filter(t => t.item === item), ...all]; return `${L.length ? `<button class="btn" ${open('thread', L[0].id)}>${many(all.length, 'thread')}</button>` : ''}<button class="btn" ${open('thread', 'new:c:' + item)}>Ask about this <kbd>A</kbd></button>`; };
// ---------- the map: which sessions and threads there are, what each covered, looked at and changed
const maps = {}, mapOf = (p = '', days = 3, node = '') => [p || 'all', days, node].join('|'), mapAt = id => { const [p, days, ...n] = id.split('|'); return { p: p === 'all' ? '' : p, days: +days || 3, node: n.join('|') }; };
async function readMap(p, days) {
  const k = p + '|' + days, x = maps[k] ||= {}; if (x.busy || x.at > Date.now() - 15_000) return; x.busy = true; const r = await fetch(`/api/map?p=${encodeURIComponent(p)}&days=${days}`).then(r => r.ok ? r.json() : null).catch(() => null), was = JSON.stringify(x.now);
  x.busy = false; x.at = Date.now(); x.lost = !r; if (r) x.now = r; if (V.item.startsWith('map:') && (!r || JSON.stringify(r) !== was) && getSelection().isCollapsed) draw();
}
const SES = { thread: x => x.by, chat: x => x.state === 'Asks you' ? 'Open chat, waiting for you' : x.state === 'Working' ? 'Open chat, working' : 'Open chat', closed: () => 'Closed chat', cloud: () => 'Cloud agent' };
const TIE = { covered: ['Talked about', 'Came up in'], read: ['Looked at', 'Was read by'], wrote: ['Wrote to', 'Got a message from'], drafted: ['Drafted something for', 'Has a draft from'], about: ['Is about', 'Has a thread about it'], in: ['Has', 'Belongs to'] };
function mapPage(id) {
  const { p, days, node } = mapAt(id); readMap(p, days); const x = maps[p + '|' + days], all = x.now, at = (q, d, n) => open('map', mapOf(q, d, n)), chip = (on, a, t) => `<button ${a} ${on ? 'aria-pressed="true"' : ''}>${t}</button>`;
  const bar = `<div class="mbar"><div class="chips">${chip(!p, at('', days), 'Every product')}${D.products.filter(q => q.id === p || (maps['|' + days]?.now?.nodes || []).some(n => n.p === q.id)).map(q => chip(q.id === p, at(q.id, days), esc(q.name))).join('')}</div><div class="chips">${[[1, 'Last day'], [3, '3 days'], [7, 'Week'], [30, 'Month']].map(([d, t]) => chip(d === days, at(p, d), t)).join('')}</div></div>`;
  if (p) readMap('', days); // which products have anything
  if (!all) return bar + `<p class="m">${x.lost ? 'The map could not be read.' : 'Reading...'}</p>`; if (!all.nodes.length) return bar + none('Nothing happened in that time.');
  // Choosing one thing leaves only what it touches, so it fits above its details
  const N = new Map(all.nodes.map(n => [n.id, n])), sel = N.get(node), near = new Set(sel ? [node, ...all.links.flatMap(l => l.from === node ? [l.to] : l.to === node ? [l.from] : [])] : []), M = sel ? { nodes: all.nodes.filter(n => near.has(n.id)), links: all.links.filter(l => l.from === node || l.to === node) } : all;
  const home = n => n.p || '~', last = {}; for (const n of M.nodes) if (n.at) last[home(n)] = Math.max(last[home(n)] || 0, n.at); const rank = Object.keys(last).sort((a, b) => (a === '~') - (b === '~') || last[b] - last[a]), byHome = (a, b) => rank.indexOf(home(a)) - rank.indexOf(home(b));
  const S = M.nodes.filter(n => !['product', 'topic'].includes(n.kind)).sort((a, b) => byHome(a, b) || b.at - a.at), P = M.nodes.filter(n => n.kind === 'product').sort((a, b) => (rank.indexOf(a.p) + 99) % 99 - (rank.indexOf(b.p) + 99) % 99), T = M.nodes.filter(n => n.kind === 'topic');
  const W = Math.max(940, Math.min(1240, innerWidth - 330)), PW = 170, SW = 330, TW = 250, SX = (W - SW) / 2 - 20, TX = W - TW, pos = new Map(), step = 58, gap = 18; let y = 34, was = null;
  for (const n of S) { if (was !== null && was !== home(n)) y += gap; was = home(n); pos.set(n.id, { x: SX, y, w: SW, h: 48 }); y += step; }
  // Products and topics sit level with the sessions they belong to, pushed apart where they would overlap
  const settle = (L, x, w, h, room) => { const want = L.map(n => { const Y = M.links.filter(l => l.from === n.id || l.to === n.id).map(l => pos.get(l.from === n.id ? l.to : l.from)?.y).filter(v => v !== undefined); return [n, Y.length ? Y.reduce((a, b) => a + b, 0) / Y.length : 0]; }).sort((a, b) => a[1] - b[1]); let top = 34; const over = Math.max(0, 34 + L.length * room - Math.max(y, 34 + L.length * room)); want.forEach(([n, v], i) => { const max = Math.max(y, 34 + L.length * room) - (L.length - i) * room; const at = Math.max(top, Math.min(v, max)) - over; pos.set(n.id, { x, y: at, w, h }); top = at + room; }); };
  settle(P, 0, PW, 40, 50); settle(T, TX, TW, 40, 48); const H = Math.max(...[...pos.values()].map(q => q.y + q.h)) + 20;
  const lines = M.links.map(l => { const a = pos.get(l.from), b = pos.get(l.to), same = a.x === b.x, [q, r] = a.x <= b.x ? [a, b] : [b, a], y1 = q.y + q.h / 2, y2 = r.y + r.h / 2, x1 = q.x + q.w, x2 = same ? r.x + r.w : r.x, d = same ? 26 + Math.min(70, Math.abs(y2 - y1) / 5) : (x2 - x1) / 2; return `<path class="k-${l.kind}" d="M${x1} ${y1}C${x1 + d} ${y1} ${same ? x2 + d : x2 - d} ${y2} ${x2} ${y2}"/>`; }).join('');
  const box = n => { const q = pos.get(n.id), k = n.kind; return `<button class="mn m-${k} ${n.id === node ? 'sel' : ''} ${n.state === 'Working' || n.state === 'Answering' ? 'live' : n.state === 'Asks you' ? 'mine' : ''}" ${at(p, days, n.id === node ? '' : n.id)} aria-pressed="${n.id === node}" style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px">${k === 'product' ? tile(n.p) : ''}<span><b>${esc(n.title)}</b>${k === 'product' ? '' : `<small>${k === 'topic' ? `${p ? '' : esc(pn(n.p) || 'No product') + ', '}${many(n.topics.length, 'topic')}` : `${SES[k](n)}, ${low(when(n.at))}`}</small>`}</span></button>`; };
  const used = new Set(M.links.map(l => l.kind)), key = [['covered', 'Talked about'], ['read', 'Looked at for an answer'], ['wrote', 'Wrote to'], ['drafted', 'Drafted for'], ['about', 'Is about']].filter(k => used.has(k[0]));
  const head = [[0, PW, 'Products'], [SX, SW, 'Sessions and threads'], [TX, TW, 'Topics']].map(([x, w, t]) => `<h3 style="left:${x}px;width:${w}px">${t}</h3>`).join('');
  return `${node && !sel ? '<p class="warn">The one you came from is older than this map shows, or nothing about it is on record.</p>' : ''}${sel ? `<p><button class="btn" ${at(p, days)}>Show everything</button> <span class="m">Only what this connects to, ${{ 1: 'last day', 3: 'last 3 days', 7: 'last week', 30: 'last month' }[days]}</span></p>` : `${bar}<p class="m">Click anything to see what it connects to and what it was based on.${all.more ? ` ${many(all.more, 'older session')} not shown.` : ''}</p>`}<div class="gkey">${key.map(([k, t]) => `<span><svg width="30" height="8" aria-hidden="true"><path class="k-${k}" d="M0 4H30"/></svg>${t}</span>`).join('')}</div><div class="gwrap"><div class="graph map2" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" aria-hidden="true">${lines}</svg>${head}${M.nodes.map(box).join('')}</div></div>${sel ? mapCard(sel, M, N, at, p, days) : ''}`;
}
/** What is known about the chosen thing: its memory, what each answer looked at, and everything it touches. */
function mapCard(n, M, N, at, p, days) {
  const ties = Object.entries(TIE).flatMap(([k, w]) => [1, 0].map(out => [w[out ? 0 : 1], M.links.filter(l => l.kind === k && (out ? l.from : l.to) === n.id).map(l => N.get(out ? l.to : l.from))])).filter(([, L]) => L.length).map(([t, L]) => `<div class="fact"><span class="m">${t}</span><span class="tags">${L.map(q => `<button ${at(p, days, q.id)}>${esc(q.title)}</button>`).join('')}</span></div>`).join('');
  const mem = n.kind === 'thread' ? `<div class="fact"><span class="m">Memory</span><span>${n.memory ? `Its own, over ${many(n.turns.length, 'message')}. It does not carry over to other threads.` : n.by === 'Step helper' ? 'Its own earlier questions, the checklist, and the last few messages of the chat that made it.' : 'None kept yet. The next message starts from what was said in this thread.'}</span></div>` : '';
  const turns = n.turns?.map(q => `<div class="mturn"><p><b>${esc(q.ask)}</b><small>${when(q.at)}${q.ms ? ', ' + secs(q.ms) : ''}</small></p>${q.looked.length ? `<ol>${q.looked.map(z => `<li>${esc(TOOL[z.tool] || z.tool)}${z.what ? `: ${esc(z.what)}` : ''}${z.failed ? ' <em class="pill w">Did not work</em>' : ''}</li>`).join('')}</ol>` : `<p class="m">${q.trace ? 'It looked nothing up, and answered from what it was given.' : 'No record was kept of how this was answered.'}</p>`}${q.made.map(a => `<p>Drafted ${{ reply: 'a reply to', work: 'work for', goal: 'a goal for' }[a.kind]} ${esc(a.title)}: ${{ waiting: 'waiting for you', sent: 'sent', dropped: 'dropped', failed: 'not sent', sending: 'sending' }[a.state] || ''}</p>`).join('')}${q.changed ? `<p>Changed ${many(q.changed, 'thing')}</p>` : ''}${traceBtn(q.trace)}</div>`).join('') || '';
  const topics = n.topics?.length ? `<div class="fact"><span class="m">${n.kind === 'topic' ? 'What was said' : 'Topics'}</span><span>${n.topics.slice(0, 12).map(t => line1(open('topic', t.id), `<b>${esc(t.name)}</b><small>${esc(t.outcome)}</small>`, '')).join('')}${n.topics.length > 12 ? `<p class="m">and ${n.topics.length - 12} more</p>` : ''}</span></div>` : '';
  return `<section class="mcard"><header><div><h2>${esc(n.title)}</h2><p class="m">${n.kind === 'product' ? 'Product' : n.kind === 'topic' ? `Topic${n.p ? ' in ' + esc(pn(n.p)) : ''}` : `${SES[n.kind](n)}, ${low(when(n.at))}${n.about ? `, about ${esc(n.about)}` : ''}`}</p></div><span>${n.open ? `<button class="btn main" ${open(...n.open.split(/:(.*)/s))}>Open it</button>` : n.url ? `<a class="btn main" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">Open it</a>` : n.kind === 'product' ? `<button class="btn main" data-go="today" data-p="${esc(n.p)}">Open it</button>` : ''}</span></header>${mem}${turns}${ties}${topics}</section>`;
}
// ---------- what is on record behind a past topic, decision or chat. Read when it is opened, and again after a minute.
const recs = {}, GONE = 'The full chat is no longer on this computer, so only its summary is left.';
function onRecord(id, from = '') {
  const x = recs[id] ||= {}, [chat, at] = id.split('|'); if (x.busy || x.at > Date.now() - 60_000) return x.now; x.busy = true;
  fetch(from || (at === undefined ? '/api/record?id=' + encodeURIComponent(id) : `/api/exchange?chat=${encodeURIComponent(chat)}&at=${encodeURIComponent(at)}`), { headers: { 'x-ade-token': D.token } }).then(r => r.ok ? r.json() : { [r.status === 404 ? 'none' : 'failed']: true }).catch(() => ({ failed: true }))
    .then(now => { const same = JSON.stringify(x.now) === JSON.stringify(now), show = () => getSelection().isCollapsed && !document.activeElement?.dataset.draft ? (draw(), redraft()) : setTimeout(show, 2000); Object.assign(x, { now, busy: false, at: Date.now() }); if (!same) show(); });
  return x.now;
}
const lead = (p, part = '') => p ? `<b>For ${esc(pn(p))}${part ? ', ' + esc(part) : ''}:</b> ` : '', points = L => L.length ? `<div class="md"><ul>${L.map(x => `<li>${inline(x)}</li>`).join('')}</ul></div>` : '';
const fromChat = (t, who = '') => `<p class="m">${who}${day(t.at)}${t.chat ? `, in the chat <button class="a" ${open('chat', t.chat)}>${esc(t.chatName || 'without a name')}</button>` : ''}</p>`;
/** Whether it still holds, only where a record says so. */
function stands(r, t, times = []) {
  const holds = d => d.status === 'accepted', W = t.state ? [] : (r?.decisions || []).filter(x => x.status && !x.file && !x.related).sort((a, b) => holds(a) - holds(b)), over = D.decisions.filter(x => x.chat === t.chat && x.state && times.includes(x.at));
  return W.map(d => `<p>${holds(d) ? 'Still holds' : 'No longer holds'}: marked ${esc(d.status)} in <button class="a" ${open('choice', t.p + '|' + d.i)}>${esc(d.title)}</button></p>`).join('') + over.map(x => `<p>No longer true: <button class="a" ${open('decision', x.id)}>${esc(x.text)}</button></p>`).join('');
}
const out = (url, name, right, onlyHere = false) => /^https:\/\/github\.com\//.test(url) ? `<a class="line" href="${esc(url)}" target="_blank" rel="noreferrer"><span>${name}</span><i>${right}</i></a>` : `<div class="line"><span>${name}${onlyHere ? '<small>Only on this computer</small>' : ''}</span><i>${right}</i></div>`;
/** What came of it, each opening as it does elsewhere. */
function came(r, p, id) {
  const top = '<h2>What came of it</h2>'; if (!r) return top + '<p class="m">Looking through the chat...</p>'; if (r.gone || r.failed || r.none) return `${top}<p class="warn">${r.gone ? GONE : 'The chat could not be read. Try again in a minute.'}</p>`;
  const few = (L, f, n = 6) => L.slice(0, n).map(f).join('') + (L.length > n ? `<p class="m">and ${L.length - n} more</p>` : ''), prs = L => few(L, x => { const name = `${esc(x.title || 'Opened in this chat')}<small>Pull request ${x.n}</small>`; return x.here ? line1(open('pr', p + '|' + x.n), name, x.state) : out(x.url, name, x.state); }), commits = L => few(L, c => out(c.url, `${esc(c.text)}<small>Commit</small>`, day(c.at), c.onlyHere));
  const pics = r.files.map((f, n) => ({ ...f, n })).filter(f => f.picture), files = r.files.filter(f => !f.picture && !r.decisions.some(d => !d.related && f.file.endsWith(D.products.find(x => x.id === p)?.choices[d.i]?.file))), known = f => D.products.find(x => x.id === p)?.pictures.some(y => y.file === f.file);
  const pic = f => { const img = `<img alt="${esc(lastName(f.file))}" src="/past-picture?id=${encodeURIComponent(id)}&n=${f.n}&t=${D.token}">`; return `<div>${known(f) ? `<button class="pic" ${open('picture', p + '|' + f.file)}>${img}</button>` : f.url ? `<a class="pic" href="${esc(f.url)}" target="_blank" rel="noreferrer">${img}</a>` : `<span class="pic">${img}</span>`}<small>${esc(lastName(f.file))}</small></div>`; };
  const note = d => d.related ? `Names ${esc(d.names)}. Not known to come from this.` : '', decs = L => few(L, d => d.file ? `<section class="wrote"><h3>${esc(d.title)}</h3><p class="m">${note(d) ? note(d) + ' In' : 'Written decision in'} ${esc(d.file)}</p>${plainMd(d.text)}</section>` : line1(open('choice', p + '|' + d.i), `${esc(d.title)}<small>${note(d) || 'Written decision'}</small>`, '')), near = r.decisions.filter(d => d.related);
  const all = decs(r.decisions.filter(d => !d.related)) + prs(r.prs) + commits(r.commits) + few(files, f => out(f.url, `${esc(lastName(f.file))}<small>${/\.html?$/i.test(f.file) ? 'Page' : 'File'}</small>`, '', f.onlyHere)) + (pics.length ? `<div class="grid">${few(pics, pic)}</div>` : '');
  return `${top}<div class="came">${all || none('No commits or files found for this.')}` + (near.length ? `<h3>Related decisions</h3>${decs(near)}` : '') + (r.later.prs.length + r.later.commits.length ? `<h3>Later in the same chat</h3><p class="m">Not known to come from this.</p>${prs(r.later.prs)}${commits(r.later.commits)}` : '') + '</div>';
}
const plainMd = s => md(s).replaceAll('data-answer=', 'disabled data-was='); // options in old words are not buttons any more
const SAID = r => `<h2>What was said</h2>${r?.said?.some(x => x.id) ? '<p class="m">Words in quotes are exactly yours. Press one to read it in full.</p>' : ''}`;
/** One exchange in the owner's own words, opening in full. Without a clear match, its summary. */
const saidRow = (t, q, x) => x?.id ? row(open('past', t.chat + '|' + x.id), `“${esc(short(x.words))}${x.more ? '…' : ''}”`, esc(q.gist), when(q.at)) : `<div class="row"><span>${esc(q.ask)}<p>${esc(q.gist)}</p>${x ? '<small class="m">Summary only. The exact message could not be found for certain.</small>' : ''}</span><i>${when(q.at)}</i></div>`;
const ITEM = {
  launch(id) { const a = D.launch.asks.find(x => x.id === id); return ['Launch', a ? `<h1>Launch ${esc(pn(a.p))}?</h1><p class="m">${esc(a.by)} asked ${low(when(a.at))}. Nothing starts until you press Launch.</p>${launchBox(a.p, 'ask', id)}` : '<h1>This request is gone</h1><p class="m">It was launched or dismissed.</p>']; },
  map(id) { return ['How it all connects', mapPage(id)]; },
  view(id) {
    const [p, sec, f = ''] = [id.slice(0, id.indexOf('|')), ...id.slice(id.indexOf('|') + 1).split(/\|(.*)/s)], s = SECTIONS.find(x => x[0] === sec), d = plainUrl(f), x = f && [...(D.products.find(q => q.id === p)?.drawings || []), ...(D.companyDrawings[p] || [])].find(y => d.endsWith('|' + y.file));
    return s && [`${p ? pn(p) : 'Chief of staff'}, ${s[0] === 'today' && p ? s[2] : s[1]}`, x ? `<h1>${esc(x.name)}</h1>` : ''];
  },
  thread(id, side = false) {
    const x = threadAt(id); if (!x) return ['Thread', `<h1>This ${/^(new:)?s:/.test(id) ? 'step' : 'thread'} is gone</h1>`];
    const pin = !x.fresh && !x.step && D.chief.pins[x.t], pic = pin && picOf(pin.item);
    const gone = pin && (!pic ? 'That picture is no longer here. This is how it looked.' : pin.old ? 'The picture has changed since. This is how it looked when you marked it.' : ''), lost = pin?.gone ? 'An image kept of it is gone, so Claude may no longer be able to look at it.' : '';
    const about = side && !(pin && (gone || lost)) ? `<p class="m tabout2">${pin ? 'About a place on' : x.step ? 'About the step' : 'About'} <b>${esc(pin ? pic.name : x.about)}</b>${pin ? ` <button class="a" data-topin="${esc(x.t)}">Show it</button>` : ''}</p>` : pin ? `<figure class="closeup">${lost ? '' : `<img alt="Close-up of the marked place" src="/pin?t=${encodeURIComponent(x.t)}">`}<figcaption><span>A place on <b>${esc(pic?.name || pin.item.split('|').at(-1))}</b>${lost || gone ? '<br>' + (lost || gone) : ''}</span>${pic ? `<button class="btn" data-topin="${esc(x.t)}">${side ? 'Show it' : 'Back to the picture'}</button>` : ''}</figcaption></figure>` : !x.item ? '' : `<p class="tabout"><span>${x.step ? 'About this step:' : 'About:'} <b>${esc(x.about)}</b></span><button class="a" ${open(...x.item.split(/:(.*)/s))}>${x.step ? 'Back to the step' : x.item.startsWith('view:') ? 'Go to that page' : 'Open it'}</button></p>`;
    return [`Thread with the ${x.step ? 'step helper' : 'chief of staff'}`, about + (x.fresh ? `<h1>What do you want to know?</h1><p class="m">Ask below, or say what to change. This starts a thread of its own, so it does not mix with the others.</p><p class="quick">${(x.step ? ['Show me exactly how', 'What does it cost?', 'Why is this needed?'] : ['Explain this simply', 'What should I do about it?']).map(q => `<button data-say="${q}">${q}</button>`).join('')}</p>`
      : x.L.map(y => `<section class="turn">${x.step ? sayStep(x.g, x.step, y.q, y.k) : chiefTurn({ ...y, about: '' })}</section>`).join(''))];
  },
  trace(id) {
    readTrace(id); const t = traces[id]; if (typeof t === 'string') return ['What happened', t === 'gone' ? '<h1>No record was kept</h1><p class="m">Only the newest 300 answers keep one.</p>' : '<p class="m">Reading...</p>'];
    const n = x => x.toLocaleString('en-US'), fact = (k, v) => `<div class="fact"><span class="m">${k}</span><span>${v}</span><span></span></div>`;
    return ['What happened', `<h1>How the ${esc(low(t.who))} answered</h1>${t.failed ? `<p class="warn">It failed: ${esc(t.failed)}</p>` : ''}${fact('Took', secs(t.ms))}${fact('Model', esc(t.model || 'Not known'))}${fact('Read', `${n(t.read)} tokens over ${many(t.turns, 'turn')}`)}${fact('Wrote', `${n(t.wrote)} tokens`)}
<h2>What it did</h2>${t.steps.map(s => `<section class="tstep"><p><b>${esc(TOOL[s.tool] || s.tool)}</b>${s.failed ? ' <em class="pill w">Did not work</em>' : ''}<small>after ${secs(s.at)}</small></p><pre>${esc(s.asked)}</pre>${s.got ? `<pre class="got">${esc(s.got)}</pre>` : ''}</section>`).join('') || '<p>It used no tools. It answered from what it was given, below.</p>'}
<h2>What it was given</h2><pre class="given">${esc(t.given)}</pre><h2>Its instructions</h2><pre class="given">${esc(t.rules)}</pre><h2>What it could use</h2><p>${t.could.map(x => esc(TOOL[x] ? `${x} (${low(TOOL[x])})` : x)).join(', ') || 'Nothing'}</p>`];
  },
  session(id) { const d = sess(id); return d && [d.strategy ? `Strategy for ${pn(d.p)}` : `Project in ${pn(d.p)}`, session(d)]; },
  run(id) {
    const r = D.drive.runs.find(x => x.id === id); if (!r) return;
    const b = (k, t, main) => `<button class="btn ${main ? 'main' : ''}" data-run="${k}" data-id="${r.id}">${t}</button>`;
    return [`Agent work in ${pn(r.p)}`, `<h1>${esc(r.title)}</h1><p class="${NEEDS.includes(r.state) ? 'w' : 'on'}">${RUN[r.state]}</p><p class="m">${esc(r.who)}, ${r.state === 'proposed' ? 'asked for' : 'started'} ${when(r.at)} by ${r.by === 'You' ? 'you' : r.by === 'The lead' ? 'the lead' : r.by === 'Keep going' ? 'Keep going' : esc(r.by[0].toLowerCase() + r.by.slice(1))}</p>${r.note ? `<p class="warn said">${esc(short(r.note))}</p>` : ''}
<p>${r.state === 'proposed' ? b('approve', 'Start it', 1) : ''}${r.state === 'ready' && r.repo ? b('publish', 'Open a pull request', 1) : ''}${r.state === 'failed' ? b('again', r.unsynced ? 'Start from the GitHub copy anyway' : 'Try again', 1) : ''}${r.url ? `<a class="btn" href="${esc(/^https:/.test(r.url) ? r.url : '#')}" target="_blank" rel="noreferrer">${r.pr ? 'See it on GitHub' : 'Watch or talk to the agent'}</a>` : ''}${['merged', 'closed', 'review'].includes(r.state) ? '' : b('drop', r.state === 'working' ? 'Stop it' : 'Drop it')}</p>
${reviewBox(r).replace('<h2>What the agent says</h2>', '')}${r.summary ? `<h2>What it did</h2>${md(r.summary)}` : ''}${r.files ? `<h2>Files changed</h2><pre>${esc(r.files)}</pre>` : ''}${r.terminal && !['merged', 'closed'].includes(r.state) ? `<h2>Its screen</h2><pre class="screen" data-screen="${r.id}">Reading...</pre>${keys(r.id)}` : ''}<h2>What it was asked</h2><p class="said">${esc(short(r.task))}</p>${r.copy ? `<p class="m"><small>Its copy: ${esc(lastName(r.copy))}</small></p>` : ''}`];
  },
  pr(id) {
    const n = id.lastIndexOf('|'), p = D.products.find(x => x.id === id.slice(0, n)), x = p?.prs.find(y => y.n === +id.slice(n + 1)); if (!x) return ['Pull request', '<h1>This pull request is no longer open</h1>'];
    return [`Pull request ${x.n} in ${p.name}`, `<h1>${esc(x.title)}</h1><p class="${x.checks === 'Checks failed' ? 'w' : 'm'}">${x.checks}, opened ${low(day(x.at))}, ${many(x.files.length, 'file')} changed</p><p><button class="btn main" data-merge="${x.n}" data-of="${esc(p.id)}" ${x.draft || x.checks !== 'Checks passed' && x.checks !== 'No checks' ? 'disabled' : ''}>${x.draft ? 'Still a draft' : 'Merge it'}</button><a class="btn" href="${esc(/^https:\/\/github\.com\//.test(x.url) ? x.url : '#')}" target="_blank" rel="noreferrer">See it on GitHub</a></p>${x.checks === 'Checks failed' && !D.drive.products[p.id].cannot ? `<p><button class="btn main" data-fix="${x.n}" data-of="${esc(p.id)}">Have an agent fix the checks</button></p>` : ''}${x.checks === 'No checks' ? '<p class="warn">Nothing has tested this automatically.</p>' : ''}${reviewBox(D.drive.runs.find(r => r.p === p.id && r.pr === x.n))}${x.body ? md(x.body.replace(/<!--[\s\S]*?-->/g, '').replace(/^ADE-run:.*$/m, '')) : none('It has no description.')}`];
  },
  // What the person has to do by hand, one step at a time, with questions answered inside the step
  guide(id) {
    const g = D.guides.find(x => x.id === id); if (!g) return ['Steps', '<h1>These steps were removed</h1>'];
    const n = g.steps.filter(s => s.done).length, at = s => `data-id="${id}" data-n="${s.id}"`, L = g.steps, put = laterOf(g);
    return [`Steps for you${g.p ? ' in ' + pn(g.p) : ''}`, `<div class="guide"><h1>${esc(g.title)}</h1><p class="m">${esc(g.why)}</p><div class="prog"><span class="bar"><i class="v" data-w="${g.steps.length ? 100 * n / g.steps.length : 0}"></i></span><b>${n} of ${g.steps.length} done</b>${put ? `<button class="btn" ${edit('bring_back', { item: put.item })}>Saved for later${put.until ? ', back ' + dateOf(put.until) : ''}. Bring it back</button>` : n === g.steps.length ? '' : `<button class="btn" ${edit('save_for_later', { item: id })}>Do this later</button>`}</div>
${L.map((s, i) => { const off = s.done || s.later; return `<section class="gs ${s.done ? 'done' : s.later ? 'done later' : ''}"><button class="tick" ${edit('change_step', { step: s.id, done: !s.done })} data-next role="checkbox" aria-checked="${s.done}" aria-label="Mark step ${i + 1} ${s.done ? 'not done' : 'done'}">${s.done ? '✓' : i + 1}</button><div><h2>${esc(s.title)}</h2>${off ? `${s.done && s.result?.length ? `<div class="told">${s.result.map(r => `<p><b>${esc(r.question)}</b><br>${Array.isArray(r.answer) ? `${r.answer.filter(x => x.done).length} of ${r.answer.length} ticked` : esc(r.answer) || 'Left empty'}</p>`).join('')}<p class="m">${s.told ? `Sent to "${esc(g.name)}".` : s.deliver ? `Goes to "${esc(g.name)}" when it stops working.` : `"${esc(g.name)}" can read this.${s.note ? ' ' + esc(s.note) : ''}`}</p></div>` : ''}${s.later && !s.done ? `<p class="m">Saved for later${s.later.until ? ', back ' + dateOf(s.later.until) : ''} <button class="a" ${edit('bring_back', { item: s.id })}>Bring it back</button></p>` : ''}${stepThreads(g, s, true)}` : `${drawBlocks(g, s)}<ul class="acts2">${s.actions.map(a => `<li>${rich(a)}</li>`).join('')}</ul>${s.commands.map((c, k) => `<div class="cmd"><code>${esc(c)}</code><button class="btn" data-copy="${esc(c)}">Copy</button><button class="btn main" ${at(s)} data-cmd="${k}">Run it</button></div>`).join('')}${(s.suggested || []).map(c => `<div class="cmd"><code>${esc(c)}</code><button class="btn" data-copy="${esc(c)}">Copy</button></div><p class="m">Check this before you run it. It may not be the agent's own command, or it may need an earlier one first.</p>`).join('')}${s.terminal && D.terms.some(x => x.t === s.terminal) ? `<p><button class="btn" data-term="${esc(s.terminal)}">Show its terminal</button></p>` : ''}${(s.files || []).map(f => /\.md$/.test(f.as) ? `<div class="paper" data-paper="/step-file?f=${f.as}">${read['/step-file?f=' + f.as] ?? '<p class="m">Reading...</p>'}</div>` : `<img class="stepshot" alt="${esc(f.name)}, from the agent" src="/step-file?f=${f.as}">`).join('')}${s.links.map((l, k) => l.qr ? `<figure class="qr"><img alt="QR code for ${esc(l.url)}" src="/qr?g=${id}&s=${s.id}&n=${k}"><figcaption><b>${esc(l.label)}</b>Scan it with your phone.<br><a href="${esc(l.url)}" target="_blank" rel="noreferrer">${esc(l.url)}</a></figcaption></figure>` : `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noreferrer">${esc(l.label)}</a>`).join('')}${s.works ? `<p class="works"><b>It worked if:</b> ${rich(s.works)}</p>` : ''}
${stepThreads(g, s)}${s.blocks?.some(isAsk) ? `<button class="btn main" ${at(s)} data-answerstep>Send my answers</button>` : `<button class="btn main" ${edit('change_step', { step: s.id, done: true })} data-next>Done, next step</button>`}<button class="btn" ${edit('save_for_later', { item: s.id })}>Save for later</button><button class="btn" ${edit('remove_step', { step: s.id })}>Remove</button>`}</div></section>`; }).join('')}
${g.made ? '' : `<section class="gs fin"><span class="tick">✉</span><div><h2>Tell the agent</h2>${g.sent ? `<p class="m">Sent ${when(g.sent)}.</p>` : `<p class="m">This goes to "${esc(g.name)}". Fill in any blanks first.</p><textarea rows="3" data-draft="${id}:tell" aria-label="Message to the agent">${esc(g.tell)}</textarea><button class="btn ${n === g.steps.length ? 'main' : ''}" data-tellagent="${id}">Send it</button>`}</div></section>`}
${g.next.length ? `<h2>What the agent does next</h2><ol class="after">${g.next.map(x => `<li>${rich(x)}</li>`).join('')}</ol>` : ''}${g.source ? `<h2>The agent's original message</h2><div class="paper small">${md(g.source)}</div>` : `<p class="m">Made for you by "${esc(g.name)}".</p>`}<p><button class="a" data-dropsteps="${id}">Remove this checklist</button></p></div>`];
  },
  chief() {
    const L = threads().filter(t => t.id.startsWith('c:')), off = t => D.chief.closed[t.id.slice(2)], day0 = new Date().setHours(0, 0, 0, 0), live = t => !off(t) && (t.busy || t.send);
    const row1 = t => { const last = D.chief.messages.findLast(m => 'c:' + m.t === t.id); return `<button class="thr" ${open('thread', t.id)}><b>${named(t)}</b><i class="${t.busy ? 'on' : t.send ? 'w' : ''}">${t.busy || t.send ? how(t) : when(t.at)}</i><small>${esc(t.busy ? last.step + '...' : short(last.text).replace(/[*#`>|]/g, '').replace(/\s+/g, ' ').trim().replace(/^(.{140}\S*)\s.*$/, '$1…'))}</small>${t.about ? `<em>About ${esc(t.about)}</em>` : ''}</button>`; }, part = (name, X) => X.length ? `<h2>${name}</h2>${X.map(row1).join('')}` : '';
    return ['Chief of staff', `<h1>${L.length ? 'Your threads' : 'What should we move forward?'}</h1><p class="m">Type below to start a new thread. Open one to go on with it. Each keeps to itself, but I can look things up in the others.</p><p><button class="btn" ${open('map', mapOf())}>See how it all connects</button><button class="btn" data-say="What needs me first today, and what would you do about it?">What needs me first today?</button><button class="btn" data-say="What is stuck or spread too thin, and what should I stop?">What should I stop?</button></p>${part('Going on now', L.filter(live))}${part('Today', L.filter(t => !live(t) && !off(t) && t.at >= day0))}${part('Earlier', L.filter(t => !live(t) && !off(t) && t.at < day0))}${part('Done', L.filter(off))}`];
  },
  chat(id) {
    const c = D.chats.find(x => x.id === id); if (!c) return ITEM.past(id);
    const said = c.question ? c.said.slice(0, Math.max(0, c.said.lastIndexOf('\n>' ) > 0 ? c.said.indexOf('\n> ' + c.question.split('\n')[0]) : c.said.lastIndexOf(c.question))) || c.said : c.said;
    return [`Chat${c.p ? ' in ' + pn(c.p) : ''}`, `<h1>${esc(c.name)}</h1><p class="${TONE[c.state] || 'm'}">${c.state}, ${when(c.at)}</p>${c.question ? askCard(c.question.split('\n')) + `<p>${chatLater(c) ? `<button class="btn" ${edit('bring_back', { item: c.id })}>Saved for later. Bring it back</button>` : `<button class="btn" ${edit('save_for_later', { item: c.id })}>Answer later</button>`}</p>` : ''}<h2>You asked</h2><div class="you">${esc(short(c.asked)) || 'Not found in the recent part of the chat.'}</div><h2>${c.state === 'Working' ? 'It last said' : 'It answered'}</h2>${said ? md(said) + papers(c) : none(c.state === 'Working' ? 'Nothing yet.' : 'Nothing found.')}<h2>Folder</h2><p class="m">${esc(lastName(c.dir))}</p>`];
  },
  subject(id) { const n = id.indexOf('|'), s = D.digest['know:' + id.slice(0, n)]?.subjects.find(x => x.name === id.slice(n + 1)); return s && ['Subject', `<h1>${esc(s.name)}</h1>${subject(s)}`]; },
  topic(id) {
    let t = D.topics.find(x => x.id === id); if (!t) return; t = needPast()?.topics.get(id) || { ...t, threads: [] };
    const r = onRecord(id), H = t.threads, part = D.digest['know:' + t.p]?.subjects.find(s => s.topics.includes(id))?.name;
    return [`Topic${t.p ? ' in ' + pn(t.p) : ''}`, `<h1>${esc(t.name)}</h1><p>${lead(t.p, part)}${esc(H.length === 1 ? H[0].summary : H.map(h => h.title).join('; '))}</p>${t.outcome ? `<p><b>How it ended:</b> ${esc(t.outcome)}</p>` : ''}${fromChat(t)}${stands(r, t, H.flatMap(h => h.turns.map(q => q.at)))}${came(r, t.p, id)}${SAID(r)}${H.map(h => `${H.length > 1 ? `<h3>${esc(h.title)}</h3><p>${esc(h.summary)}</p>` : ''}${points(h.points)}${h.turns.map(q => saidRow(t, q, r?.said?.find(x => x.at === q.at))).join('')}`).join('')}<h2>Continue the chat</h2>${resume(t.chat, t.chatName)}`];
  },
  decision(id) {
    let d = D.decisions.find(x => x.id === id); if (!d) return; d = needPast()?.decisions.get(id) || { wanted: [], result: [], open: [] }; d = { ...d, ...D.decisions.find(x => x.id === id) }; const l = (t, L) => L.length ? `<h2>${t}</h2>${points(L)}` : '', r = d.chat ? onRecord(id) : null;
    return [`Decision${d.p ? ' in ' + pn(d.p) : ''}`, `<h1>${esc(d.text)}</h1>${d.wanted.length ? `<p>${lead(d.p)}${d.wanted.map(inline).join(' ')}</p>` : ''}${d.result.length ? `<p><b>How it ended:</b> ${d.result.map(inline).join(' ')}</p>` : ''}${fromChat(d, `Decided by ${d.by === 'You' ? 'you' : esc(low(d.by.replace(/^An /, 'an ')))}${d.edited ? `, corrected by ${esc(d.editedBy || 'you')}` : ''}, `)}${d.state ? `<p class="warn">No longer true${d.editedBy ? ', says ' + esc(d.editedBy) : ''}</p>` : ''}${d.same ? `<p>Written in the repo as ${toDec(d.same)}</p>` : (d.uses?.length || d.replaces?.length || d.changes?.length) && !d.state ? aboutDec(decided().at.get('decision:' + id)) : ''}${stands(r, d)}${editing === 'd' + id ? `<div class="edit"><textarea data-draft="d${esc(id)}" rows="3" aria-label="The decision">${esc(d.text)}</textarea><button class="btn main" data-savedecision="${esc(id)}">Save</button><button class="btn" data-edit="">Cancel</button></div>` : `<p><button class="btn" data-edit="d${esc(id)}">Change the wording</button><button class="btn" ${edit('change_decision', { decision: id, state: d.state ? 'holds' : 'reversed' })}>${d.state ? 'It still holds' : 'No longer true'}</button><button class="btn" ${edit('change_decision', { decision: id, state: 'removed' })} data-close>Remove</button></p>`}${d.chat ? `${came(r, d.p, id)}${SAID(r)}${saidRow(d, { at: d.at, ask: d.wanted[0] || d.text, gist: '' }, r?.said?.[0])}${l('Worth knowing', d.open)}<h2>Continue the chat</h2>${resume(d.chat, d.chatName)}` : '<p class="m">You recorded this here.</p>'}`];
  },
  // One exchange of a past chat in full, with the one before and after it
  past(id) {
    const [chat, at = ''] = id.split('|'), r = onRecord(`${chat}|${at}`), go = (to, words) => to ? `<p><button class="btn" ${open('past', chat + '|' + to)}>${words}</button></p>` : '', head = r?.name ? `<h1>${esc(r.name)}</h1>` : '<h1>A past chat</h1>';
    if (!r?.L) return ['Chat', head + (!r ? '<p class="m">Reading the chat...</p>' : `<p class="warn">${r.failed ? 'This chat could not be read. Try again in a minute.' : r.gone ? GONE : r.lost ? 'That message is not in the chat any more.' : 'The app does not list this chat, so it cannot be opened here.'}</p>${r.gone || r.lost ? resume(chat, r.name) : ''}`)];
    return [`Chat${r.p ? ' in ' + pn(r.p) : ''}`, `${head}${go(r.before, 'Earlier messages')}<div class="talk">${r.L.map(t => `<section class="turn ${t.id === r.id ? 'this' : ''}">${t.other ? `<p class="you setup">${t.other === 'unknown' ? 'A message with no record of who wrote it' : 'A message from another agent'}, left out</p>` : t.asked ? `<p class="you">${esc(short(t.asked))}</p>` : ''}<p class="by"><b>The agent</b> ${when(t.at)}${t.id === r.id && at ? ', the message you opened' : ''}</p>${t.said ? plainMd(t.said) : none('No answer in words.')}</section>`).join('')}</div>${go(r.after, 'Later messages')}<h2>Continue the chat</h2>${resume(chat, r.name)}`];
  },
  choice(id) { const [pid, i] = id.split('|'), p = D.products.find(x => x.id === pid), c = p?.choices?.[i]; if (!c) return; const r = onRecord(`choice:${id}:${c.title}`, `/api/choice?p=${encodeURIComponent(pid)}&i=${i}`); return [`Decision in ${p.name}`, `<h1>${esc(c.title)}</h1>${aboutDec(decided().at.get('choice:' + id))}${r?.title === c.title ? md(r.text) : `<p class="m">${r ? 'This could not be read. Try again in a minute.' : 'Reading...'}</p>`}`]; },
  case(id) {
    const [pid, cid] = id.split('|'), p = D.products.find(x => x.id === pid), c = p?.useCases.find(x => x.id === cid); if (!c) return;
    return [`Feature in ${p.name}`, `<h1>${esc(c.title)}</h1><p class="m">${STATUS[c.status] || 'Not written yet'}. ${c.clash ? '' : planOf(p, c) + '.'}</p>${c.clash ? planOf(p, c) : ''}${(h => h ? `<p class="warn"><b>Waits for you:</b> ${esc(h.why)}${h.by === 'You' ? '' : `<br><small>Asked by ${esc(h.by[0].toLowerCase() + h.by.slice(1))}</small>`}</p><p><button class="btn main" data-lift="${esc(cid)}" data-of="${esc(pid)}">I checked it, allow</button></p>` : c.status === 'verified' ? '' : `<p><button class="btn" data-hold="${esc(cid)}" data-of="${esc(pid)}">Wait for me before starting this</button></p>`)(D.drive.holds.find(h => h.p === pid && h.feature === cid))}<h2>Who it is for</h2><p>${esc(c.statement) || 'Not written yet.'}</p>${(L => `<div class="decs">${decsIn(L)}${decParts(byNeed(L, c))}</div>`)(forCase(decided().L, p, c))}${c.notes ? `<h2>Notes from the builder</h2>${md(c.notes)}` : ''}`];
  },
  milestone(id) {
    const [pid, mid] = id.split('|'), p = D.products.find(x => x.id === pid), m = p?.milestones.find(x => x.id === mid); if (!m) return;
    return [`Milestone in ${p.name}`, `<h1>${esc(m.name)}</h1><div class="goal">${bar(m)}<small>${m.cases.filter(done).length} of ${m.cases.length} checked</small></div><h2>Use cases it delivers</h2>${m.cases.map(caseRow(p)).join('') || none('None are listed yet.')}`];
  },
  box(id) {
    const [p, file, b] = id.split('|'), url = drawUrl(p, file), T = Diagram.words(url, b);
    if (!T) { Diagram.ready(url).then(() => { if (Diagram.words(url, b)) draw(); }); return ['Part of a diagram', '<p class="m">Reading...</p>']; }
    const COMMON = /^(the|and|for|with|from|that|this|into|your|you|are|not|has|have|all|one|its|can|what|when|how|app|data|user|agent|agents|work|product)$/, W = [...new Set(T[0].toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !COMMON.test(w)))];
    const hit = s => W.length && W.filter(w => new RegExp('\\b' + w).test(s.toLowerCase())).length >= Math.min(2, W.length), here = q => q === p || q.startsWith(p + '/'), P = D.products.filter(q => here(q.id));
    const S = [['Features', P.flatMap(q => q.useCases.filter(c => hit(c.title + ' ' + c.statement)).map(c => line1(open('case', q.id + '|' + c.id), esc(c.title), STATUS[c.status] || '')))],
      ['Being changed now', P.flatMap(q => q.prs.filter(x => hit(x.title)).map(x => line1(open('pr', q.id + '|' + x.n), esc(x.title), 'Pull request')))],
      ['Decisions', D.decisions.filter(d => here(d.p) && hit(d.text)).slice(0, 6).map(d => line1(open('decision', d.id), esc(d.text), when(d.at)))],
      ['Talked about', D.topics.filter(t => here(t.p) && hit(t.name + ' ' + t.outcome)).slice(0, 6).map(t => line1(open('topic', t.id), esc(t.name), when(t.at)))],
      ['Recent changes', P.flatMap(q => q.commits.filter(c => hit(c.text))).slice(0, 6).map(c => `<div class="row"><span>${esc(c.text)}</span><i>${when(c.at)}</i></div>`)]].filter(x => x[1].length);
    readWhy(p, file); const w = whys[whyKey(p, file)], y = w.parts[b], KIND = { choice: 'Decision in the repo', view: 'Direction', decision: 'Decision', topic: 'Past chat' };
    const reason = `<h2>Why it is this way</h2>${y ? `<p class="because">${esc(y.why)}</p>${y.sources.map(q => `<button class="cite" ${open(...q.item.split(/:(.*)/s))}><q>${esc(q.quote)}</q><small>${KIND[q.item.split(':')[0]]}: ${esc(q.title)}</small></button>`).join('')}<p class="m"><small>Claude's reading of the words quoted here.</small></p>` : `<p>${w.looking || w.waiting || !w.known ? 'Looking through what was decided and said. This takes about a minute the first time...' : w.failed ? 'The search did not finish. It tries again later.' : 'No reason is on record for this part.'}</p>`}<p><button class="btn" data-say="Why is this part of the diagram there, and why was it done this way? Say what is on record and what is only your guess.">${y ? 'Ask more about why' : 'Ask why'}</button></p>`;
    return [`Part of ${pn(p)}`, `<h1>${esc(T[0])}</h1>${T.slice(1).map(t => `<p>${esc(t)}</p>`).join('')}${reason}${S.map(([h, L]) => `<h2>${h}</h2>${L.join('')}`).join('')}${S.length ? '<p class="m"><small>These lists are matched by name, so some may be off.</small></p>' : ''}`];
  },
  picture(id) {
    const n = id.indexOf('|'), p = D.products.find(x => x.id === id.slice(0, n)), x = p?.pictures.find(y => y.file === id.slice(n + 1)), left = drafts[draftOf('picture:' + id)]; if (!x) return left && ['Picture', `<h1>This picture is gone</h1><p>Your comment was not sent:</p><p class="you">${esc(left)}</p><p><button class="btn" data-cancelpin="${esc('picture:' + id)}">Discard it</button></p>`];
    return [`Picture in ${p.name}`, `<h1>${esc(x.name)}</h1><div class="dbar"><small>${x.at ? 'Changed ' + low(day(x.at)) : 'No date'}</small><span class="tools2"><button class="btn" data-max="picture">Maximize</button>${sourceBtn(p.id, x.file)}</span></div>${hint('picture:' + id)}${pane('picture:' + id, x)}<p class="m">${esc(x.file)}</p>`];
  },
};

// ---------- places marked on a picture. Click for a point or drag for a box, then ask about it there. What is half written stays with its picture until it is sent or cancelled.
const placed = {}, sizes = {}; // placed, by picture: a place as shares of its size, v: the version on screen then, aim: the keyboard is still moving it. sizes: so a redraw keeps its height before the picture is back
let drag = null, dragged = false, seek = ''; // seek: the thread whose pin to show next
const share = n => Math.min(1, Math.max(0, n)), draftOf = item => 'pin:' + item;
const picOf = item => { const n = item.indexOf('|'), p = D.products.find(x => x.id === item.slice(8, n)), x = p?.pictures.find(y => y.file === item.slice(n + 1)); return x && { ...x, url: `${src(p.id, x.file)}&v=${x.v}` }; };
const pinsOn = item => Object.entries(D.chief.pins).filter(([, q]) => q.item === item).map(([t, q]) => ({ ...q, t, th: threadAt('c:' + t) })).filter(q => q.th).sort((a, b) => a.at - b.at);
const paneNow = () => $('#max .pane') || $('#side .pane'), at4 = m => `left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%`;
const hint = item => `<p class="hint" data-hint="${esc(item)}"></p>`;
const pane = (item, x) => `<div class="pane" data-pane="${esc(item)}" tabindex="0" role="group" aria-label="${esc(x.name)}. Press Enter to mark a place and ask about it."><img draggable="false" alt="${esc(x.name)}" src="${esc(picOf(item).url)}"><div class="pins"></div><div class="mark" hidden><i class="grip"></i><i class="grip"></i></div><div class="pinbox" hidden><textarea rows="3" data-draft="${esc(draftOf(item))}" aria-label="Your question about this place" placeholder="Ask about this place"></textarea><p><button class="btn main" data-sendpin="${esc(item)}">Send</button><button class="btn" data-cancelpin="${esc(item)}">Cancel</button><span role="status"></span></p></div></div>`;
/** Put the saved pins, and the place being written about, on every picture on screen. */
function drawPins() {
  for (const e of document.querySelectorAll('.pane')) {
    const item = e.dataset.pane, m = placed[item], L = pinsOn(item), z = sizes[e.querySelector('img').getAttribute('src')], box = e.querySelector('.pinbox'), i = box.querySelector('textarea'), k = e.querySelector('.mark');
    if (z) { e.classList.add('sized'); e.style = `--w:${z[0]};--r:${z[0] / z[1]};--tall:${z[0] / z[1] < .4 ? 1 : 0}`; }
    e.querySelector('.pins').innerHTML = L.map((q, n) => { const c = `${D.chief.closed[q.t] ? 'off' : ''} ${q.old ? 'old' : ''}`, by = L.slice(0, n).filter(o => Math.hypot(o.x - q.x, o.y - q.y) < .012).length; /* two about one spot sit side by side */ return `${q.w ? `<i class="area ${c}" style="${at4(q)}"></i>` : ''}<button class="pin ${c}" ${V.th === 'c:' + q.t ? 'aria-current="true"' : ''} style="--x:calc(${q.x * 100}% + ${by * 22}px);--y:${q.y * 100}%" ${open('thread', 'c:' + q.t)} title="${esc(q.th.L[0].ask.slice(0, 120))}" aria-label="Pin ${n + 1}${D.chief.closed[q.t] ? ', done' : ''}${q.old ? ', made on an earlier version' : ''}: ${esc(q.th.L[0].ask.slice(0, 120))}">${n + 1}</button>`; }).join('');
    k.hidden = !m; box.hidden = !m || !!m.aim || !!m.away || drag?.moved; if (document.activeElement !== i) i.value = drafts[draftOf(item)] || '';
    if (m) { k.style = at4(m); k.classList.toggle('point', !m.w); box.style = `--x:${(m.x + m.w / 2) * 100}%;top:${(m.y + m.h) * 100}%`; box.querySelector('[role=status]').textContent = m.note || ''; box.querySelector('.main').disabled = !!m.busy; }
  }
  for (const e of document.querySelectorAll('[data-hint]')) e.innerHTML = `<span class="mouse">Click a place to ask about it, or drag around a group.</span><span class="touch">Tap a place to ask about it. Drag its corners to take in a group.</span><span class="keys2">Enter places a mark, arrow keys move it, Shift and arrows make it a box, and Enter again lets you write.</span>${placed[e.dataset.hint]?.away ? '<b>Your half-written question is kept. Click the picture to go on with it.</b>' : ''}${pinsOn(e.dataset.hint).some(q => q.old) ? '<b>A dashed pin was made on an earlier version of this picture, so it may point at something else now.</b>' : ''}`;
  const p = seek && paneNow()?.matches('.sized') && paneNow().querySelector(`[data-item="${CSS.escape('thread:c:' + seek)}"]`); if (p) { seek = ''; p.scrollIntoView({ block: 'center' }); glow(p); }
}
function compose(item, type = true) { if (placed[item]) placed[item].away = false; drawPins(); const b = paneNow()?.querySelector('.pinbox'); if (type) b?.querySelector('textarea').focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); }
function unmark(item) { delete placed[item]; delete drafts[draftOf(item)]; drawPins(); paneNow()?.focus({ preventScroll: true }); }
/** Put the box away with Esc. Words already written stay, with their mark. */
function putAway(item) { if (!(drafts[draftOf(item)] || '').trim()) return unmark(item); placed[item].away = true; drawPins(); paneNow()?.focus({ preventScroll: true }); }
/** The whole picture with the place marked, and a close-up of it, drawn here because Claude cannot open the file. */
async function shoot(item, m) {
  const i = new Image(); i.src = picOf(item)?.url || ''; await i.decode().catch(() => { throw new Error('The picture could not be read.'); });
  const W = i.naturalWidth, H = i.naturalHeight, side = Math.max(320, .45 * Math.min(W, H)), nw = Math.min(W, Math.max(side, m.w * W * 1.3)), nh = Math.min(H, Math.max(side, m.h * H * 1.3)), from = (c, n, all) => Math.min(all - n, Math.max(0, c - n / 2));
  const cut = (x, y, w, h, most) => {
    const k = Math.min(most, 1568 / Math.max(w, h)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, x, y, w, h, 0, 0, c.width, c.height); g.beginPath(); m.w ? g.rect((m.x * W - x) * k, (m.y * H - y) * k, m.w * W * k, m.h * H * k) : g.arc((m.x * W - x) * k, (m.y * H - y) * k, 16, 0, 7);
    for (const [s, n] of [['#fff', 8], ['#e00030', 4]]) { g.strokeStyle = s; g.lineWidth = n; g.stroke(); } return c.toDataURL('image/jpeg', .9).split(',')[1];
  };
  return { whole: cut(0, 0, W, H, 1), near: cut(from((m.x + m.w / 2) * W, nw, W), from((m.y + m.h / 2) * H, nh, H), nw, nh, 2) };
}
async function sendPin(item) {
  const m = placed[item], text = (drafts[draftOf(item)] || '').trim(); if (!m || m.busy) return; if (!text) { m.note = 'Write something first.'; return drawPins(); }
  const t = m.t ||= crypto.randomUUID().slice(0, 8), here = () => paneNow()?.dataset.pane === item, before = V.th, arrived = async () => { const stay = !here() || V.th && V.th !== before || document.activeElement === sayBox; delete placed[item]; delete drafts[draftOf(item)]; if (stay) { version = ''; await refresh(); return toast('Your question about the picture was sent.'); } await inThread('c:' + t); }; // someone who went elsewhere meanwhile is left there
  m.busy = true; m.note = 'Sending...'; drawPins();
  try { const { x, y, w, h, v } = m; await post('/api/ask', { text, about: thingName(item), item, t, pin: { x, y, w, h, v, ...await shoot(item, m) } }); await arrived(); } catch (e) {
    m.busy = false; m.note = /app restarted/.test(e.message) ? 'The app restarted. Press Send again.' : e.message; if (here()) document.activeElement?.blur(); version = ''; await refresh();
    if (D.chief.messages.some(x => x.t === t)) return arrived(); // it was sent, and only the reply was lost
    m.v = picOf(item)?.v || m.v; if (here()) compose(item);
  }
}
/** Where the pointer is on the picture on screen, as shares of its size. */
const whereIs = e => { const r = paneNow().querySelector('img').getBoundingClientRect(); return [share((e.clientX - r.left) / r.width), share((e.clientY - r.top) / r.height)]; };
const boxOf = (a, b) => { const [x, y] = [0, 1].map(n => Math.min(a[n], b[n], .995)); return { x, y, w: Math.min(1 - x, Math.max(.005, Math.abs(a[0] - b[0]))), h: Math.min(1 - y, Math.max(.005, Math.abs(a[1] - b[1]))) }; };
document.addEventListener('pointerdown', e => {
  dragged = false; const p = e.target.closest?.('.pane'), item = p?.dataset.pane, m = placed[item], grip = e.target.closest?.('.grip'); if (!p || p !== paneNow() || e.button || e.ctrlKey || !e.isPrimary || m?.busy || e.target.closest('button, .pinbox') || e.pointerType === 'touch' && !grip) return; // a finger on the picture scrolls the page
  const first = grip === p.querySelector('.grip'), c = grip && !m.w && [m.x, m.y]; drag = { item, was: m, x: e.clientX, y: e.clientY, c, from: !grip ? whereIs(e) : first ? [m.x + m.w, m.y + m.h] : [m.x, m.y] };
});
document.addEventListener('pointermove', e => {
  if (drag && !e.buttons) return drop(true); // let go where the page could not see it
  if (!drag || !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5 || paneNow()?.dataset.pane !== drag.item) return; drag.moved = true; const [x, y] = whereIs(e), { c, from, item, was } = drag;
  // A point grows evenly around itself. A box keeps the corner across from the one being dragged.
  const a = c ? [share(c[0] - Math.abs(x - c[0])), share(c[1] - Math.abs(y - c[1]))] : from, b = c ? [share(c[0] + Math.abs(x - c[0])), share(c[1] + Math.abs(y - c[1]))] : [x, y]; placed[item] = { v: was?.v || picOf(item).v, ...boxOf(a, b) }; drawPins();
});
const drop = back => { const d = drag; drag = null; if (!d?.moved) return; dragged = true; if (back) { if (d.was) placed[d.item] = d.was; else delete placed[d.item]; drawPins(); } else return d; };
document.addEventListener('pointerup', e => { const d = drop(); if (d) compose(d.item, e.pointerType !== 'touch' && !hand()); }); // an iPhone can call a tap a mouse
document.addEventListener('pointercancel', () => drop(true));
document.addEventListener('click', e => { const p = e.target.closest?.('.pane'), item = p?.dataset.pane; if (!p || dragged || placed[item]?.busy || e.target.closest('button, .pinbox, .grip')) return; const [x, y] = whereIs(e); if (!placed[item]?.away) placed[item] = { x, y, w: 0, h: 0, v: picOf(item).v }; compose(item, e.pointerType !== 'touch' && !hand()); });
document.addEventListener('load', e => { const i = e.target; if (!i.matches?.('.pane img')) return; sizes[i.getAttribute('src')] = [i.naturalWidth, i.naturalHeight]; drawPins(); }, true);
/** Keys while the picture itself has focus. Returns true when the key was used. */
function pinKey(e) {
  const item = e.target.matches?.('.pane') && e.target.dataset.pane, m = placed[item], d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!item || e.metaKey || e.ctrlKey || e.altKey || m?.busy) return false;
  if (e.key === 'Enter') { if (m) { m.aim = false; compose(item); } else { placed[item] = { x: .5, y: .5, w: 0, h: 0, v: picOf(item).v, aim: true }; drawPins(); } }
  else if (d && m) { const s = .01; m.aim = true; if (e.shiftKey) { m.w = Math.min(1 - m.x, Math.max(s, (m.w || s * 3) + d[0] * s)); m.h = Math.min(1 - m.y, Math.max(s, (m.h || s * 3) + d[1] * s)); m.x = Math.min(m.x, 1 - s); m.y = Math.min(m.y, 1 - s); m.w ||= s; m.h ||= s; } else { m.x = Math.min(1 - m.w, share(m.x + d[0] * s)); m.y = Math.min(1 - m.h, share(m.y + d[1] * s)); } drawPins(); paneNow().querySelector('.mark').scrollIntoView({ block: 'nearest' }); }
  else return false;
  e.preventDefault(); return true;
}

// ---------- diagrams: one at a time, drawn in the page. A box opens what we know about that part.
const drawUrl = (p, f) => `/drawing?p=${encodeURIComponent(p)}&f=${encodeURIComponent(f)}`;
const bareName = f => f.replace(/(\.excalidraw)?\.\w+$/, ''); // a picture saved from a diagram is not a second diagram
const allDrawings = of => [...Object.entries(D.companyDrawings).filter(([id]) => V.p === id || !V.p).flatMap(([id, L]) => L.map(x => ({ ...x, p: id }))), ...scope().flatMap(p => [...p.drawings.map(x => ({ ...x, p: p.id })), ...p.pictures.filter(x => x.kind === 1 && !p.drawings.some(d => bareName(d.file) === bareName(x.file))).map(x => ({ ...x, p: p.id, flat: true }))])].filter(x => x.of === of);
const shown = of => { const L = allDrawings(of); return L.find(x => x.p + '|' + x.file === plainUrl(V.f)) || L[0]; };
let stage = null;
/** Why each part is there, by diagram. Looked up when a diagram is open. */
const whys = {}, whyKey = (p, f) => p + '|' + f;
/** Put new reasons on screen, or wait until the person has finished selecting or writing. */
function showWhy(k) {
  const x = whys[k]; if (!V.item.startsWith(`box:${k}|`)) { x.shown = true; return mount(); }
  if (getSelection().isCollapsed && !document.activeElement?.dataset.draft) { x.shown = true; draw(); redraft(); } else { x.shown = false; setTimeout(() => { if (!x.shown) showWhy(k); }, 2000); }
}
async function readWhy(p, f) {
  const k = whyKey(p, f), x = whys[k] ||= { parts: {} }; if (x.busy || x.next > Date.now()) return; x.busy = true;
  const r = await fetch(`/api/why?p=${encodeURIComponent(p)}&f=${encodeURIComponent(f)}`).then(r => r.ok ? r.json() : null).catch(() => null), had = JSON.stringify([x.parts, x.looking]);
  Object.assign(x, r || {}, { busy: false, next: Date.now() + (r?.looking || r?.waiting ? 4000 : 300_000), known: !!r }); if (r?.looking || r?.waiting) setTimeout(() => { if (V.sec === 'system' || V.sec === 'product') readWhy(p, f); }, 4100);
  if (JSON.stringify([x.parts, x.looking]) !== had || !x.shown) showWhy(k);
}
function diagrams(of) {
  const L = allDrawings(of), x = shown(of); if (!x) return of === 'product' ? '' : panel('How it fits together', none('No technical diagram in the repo yet.') + (one() ? '<button class="btn" data-say="Draft a task to draw how this product fits together: its main parts, what each does, and what talks to what. Save it as an Excalidraw file in the repo\'s docs.">Have an agent draw it</button>' : ''));
  const label = y => (one() ? '' : pn(y.p) + ': ') + y.name[0].toUpperCase() + y.name.slice(1);
  return panel(of === 'product' ? 'Other maps' : 'How it fits together', `<div class="dbar">${L.length > 1 ? chips(L.map(y => [esc(encodeURIComponent(y.p + '|' + y.file)), esc(label(y))]), esc(encodeURIComponent(x.p + '|' + x.file))) : `<b>${esc(label(x))}</b>`}<small>Changed ${low(day(x.at))}</small><span class="tools2">${x.flat ? '' : '<span class="zoom"><button data-zoom="0.75" aria-label="Zoom out">&minus;</button><button data-zoom="0">Fit</button><button data-zoom="1.35" aria-label="Zoom in">+</button></span>'}<button class="btn" data-max="${of}">Maximize</button>${sourceBtn(x.p, x.file)}</span></div>${x.flat ? `<button class="flat" ${open('picture', x.p + '|' + x.file)}><img alt="${esc(x.name)}" src="${src(x.p, x.file)}"></button>` : `<div id="stage" data-of="${esc(x.p)}" data-file="${esc(x.file)}"></div>`}`, { cls: 'wide' });
}
// One picture or diagram over the whole window. The arrows still work, and Esc comes back.
let max = '', maxed = '', wide = null;
const sourceBtn = (p, f) => `<button class="btn" data-source="${esc(f)}" data-of="${esc(p)}">Open source</button>`;
async function drawMax() {
  const pic = V.item.startsWith('picture:') ? V.item.slice(8).split('|') : null, x = max === 'picture' ? pic && { p: pic[0], ...D.products.find(p => p.id === pic[0])?.pictures.find(y => y.file === pic[1]) } : max && !V.item && shown(max);
  const m = $('#max'), flat = pic || x?.flat, item = x && `picture:${x.p}|${x.file}`, key = x?.file ? max + x.p + '|' + x.file + (flat ? picOf(item).v : '') : ''; if (!key) { max = maxed = ''; wide = null; m.hidden = true; m.replaceChildren(); return drawPins(); }
  if (key === maxed) return; maxed = key; m.hidden = false; const L = pic ? neighbours() : [], i = L.indexOf(V.item);
  m.innerHTML = `<header><b>${esc(x.name[0].toUpperCase() + x.name.slice(1))}</b><span>${L.length > 1 ? `<span class="steps2"><button class="btn" data-step="-1" aria-label="Previous" ${i ? '' : 'disabled'}>‹</button>${i + 1} of ${L.length}<button class="btn" data-step="1" aria-label="Next" ${i < L.length - 1 ? '' : 'disabled'}>›</button></span>` : ''}${pic ? '' : '<button class="btn" data-zoom="0.75" aria-label="Zoom out">&minus;</button><button class="btn" data-zoom="0">Fit</button><button class="btn" data-zoom="1.35" aria-label="Zoom in">+</button>'}${sourceBtn(x.p, x.file)}<button class="btn" data-max="">Close <kbd>Esc</kbd></button></span>${flat ? hint(item) : ''}</header>${flat ? `<div class="fit">${pane(item, x)}</div>` : '<div class="full" data-full></div>'}`;
  if (flat) { wide = null; return drawPins(); }
  wide = await Diagram.show(m.querySelector('.full'), drawUrl(x.p, x.file), '', id => { max = ''; drawMax(); openItem(`box:${x.p}|${x.file}|${id}`); }, whys[whyKey(x.p, x.file)]?.parts);
}
addEventListener('resize', () => { if (max && wide) { maxed = ''; drawMax(); } });
// Plans and pictures an answer points to are shown under it, so nobody has to go and open a file
// The conversation with one agent, for the full-width view: newest exchange first in view, older ones above it
const chatOf = item => item.startsWith('chat:') ? D.chats.find(c => c.id === item.slice(5)) : item.startsWith('session:') && sess(SID()) ? leadChat(sess(SID())) : null;
const talks = {}; let back = 4, landed = '';
const talkKey = c => c.id + c.at + c.state;
async function readTalk(c) { const k = talkKey(c); if (talks[c.id]?.k === k) return; talks[c.id] = { ...talks[c.id], k }; const r = await fetch('/api/talk?chat=' + encodeURIComponent(c.id)).catch(() => null); if (r?.ok) { talks[c.id] = { k, L: await r.json() }; draw(); } else delete talks[c.id].k; }
function talk(c, name) {
  readTalk(c); const L = talks[c.id]?.L; if (!L) return '<p class="m">Reading the conversation...</p>';
  const S = L.slice(-back), last = L.at(-1), setup = t => /^You are the (strategy )?lead for/.test(t.asked);
  return `<div class="talk">${L.length > back ? `<button class="btn" data-back>Show earlier messages</button>` : ''}${S.map(t => `<section class="turn">${t.asked ? setup(t) ? '<p class="you setup">You started this lead with its goal and guardrails</p>' : `<p class="you">${esc(short(t.asked))}</p>` : ''}${t.said ? `<div class="reply"><p class="by"><b>${esc(name)}</b> ${when(t.at)}</p>${md(t.said)}${t === last ? papers(c) : ''}</div>` : ''}${t === last && c.state === 'Working' ? '<p class="busy">Working on it</p>' : ''}</section>`).join('')}</div>`;
}
const papers = c => (c.files || []).map(f => { const u = `/file?chat=${encodeURIComponent(c.id)}&f=${encodeURIComponent(f)}`; return /\.md$/i.test(f) ? `<div class="paper" data-paper="${esc(u + '&at=' + c.at)}">${read[u + '&at=' + c.at] ?? '<p class="m">Reading...</p>'}</div>` : `<img class="shot" alt="${esc(lastName(f))}" src="${esc(u)}">`; }).join('');
const read = {};
async function openPapers() { for (const e of document.querySelectorAll('[data-paper]')) { const u = e.dataset.paper; if (u in read) continue; read[u] = '<p class="m">Reading...</p>'; const r = await fetch(u).catch(() => null); read[u] = r?.ok ? md(await r.text()) : '<p class="m">This file is no longer there.</p>'; draw(); } }
let seen = {};
async function screens() { for (const e of document.querySelectorAll('[data-screen]')) { const id = e.dataset.screen; if (seen[id]) e.textContent = seen[id]; const t = await fetch('/screen?id=' + encodeURIComponent(id), { headers: { 'x-ade-token': D.token } }).then(r => r.text()).catch(() => ''); if (e.isConnected && (!getSelection() || getSelection().isCollapsed)) { seen[id] = t.replace(/\n{3,}/g, '\n\n').trim(); e.textContent = seen[id] || 'Nothing on it yet.'; } } }
setInterval(() => { if (!document.hidden) screens(); }, 3000);
async function mount() {
  const s = $('#stage'); if (!s) return; const { of, file } = s.dataset, key = of + '|' + file, box = V.item.startsWith('box:' + key + '|') ? V.item.slice(key.length + 5) : '';
  stage = await Diagram.show(s, drawUrl(of, file), box, id => openItem(`box:${key}|${id}`), whys[whyKey(of, file)]?.parts); readWhy(of, file);
}
document.addEventListener('change', e => { const k = e.target.dataset.pick; if (k) { const all = [...document.querySelectorAll(`[data-pick="${CSS.escape(k)}"]`)], v = e.target.dataset.part === '0' ? e.target.value : all.map(x => x.value).filter(Boolean).join('|'); picking[k] = v; if (k.startsWith('agent:')) act('/api/set', { p: k.slice(6), agent: v }, e.target).then(() => delete picking[k]); else draw(); } });
addEventListener('resize', () => { mount(); if (D && V.sec === 'agents' && V.f === 'graph') { const x = $('.gwrap')?.scrollLeft; draw(); if (x) $('.gwrap').scrollLeft = x; } });

// ---------- every section of a page is listed beside it, so nothing is only found by scrolling
let marks = [];
function toc(nav, box) {
  const T = box.id === 'side' ? [...box.querySelectorAll('.turn')] : [], H = T.length ? [...T.map(t => t.querySelector('.you') || t.querySelector('.by')), ...T.at(-1).querySelectorAll('h2')].filter(Boolean) : [...box.querySelectorAll('h2, .day, [data-more]')].filter(h => box.id !== 'body' && !h.closest('.guide') || !h.closest('.md')), count = h => { const s = h.matches('h2') && h.closest('.panel'); return s ? s.querySelectorAll('.line, .row, .ms').length : 0; };
  nav.hidden = H.length < 2; if (box.id === 'body') marks = [];
  nav.innerHTML = box.id === 'body' ? '<b>On this page</b>' : '';
  H.forEach(h => {
    const b = document.createElement('button'), n = count(h), t = (h.matches('[data-more]') ? h.textContent.replace('Show more, ', 'Earlier, ') : h.firstChild.textContent).trim();
    b.innerHTML = `<span>${esc(t)}</span>${n ? `<i>${n}</i>` : ''}`; if (h.closest('.need')) b.className = 'w'; if (T.length && h.matches('h2')) b.className = 'deep';
    b.onclick = () => h.matches('[data-more]') ? h.click() : (h.closest('.panel') || h).scrollIntoView({ block: 'start' });
    nav.append(b); if (box.id === 'body') marks.push([h, b]);
  });
}
function here() { const top = $('#page').getBoundingClientRect().top + 90, end = $('#page').scrollTop + $('#page').clientHeight >= $('#page').scrollHeight - 4 && $('#page').scrollTop > 0; const now = end ? marks.at(-1) : marks.filter(([h]) => h.getBoundingClientRect().top <= top).at(-1) || marks[0]; marks.forEach(m => m[1].toggleAttribute('aria-current', m === now)); }
$('#page').addEventListener('scroll', here, { passive: true });

// ---------- one box, always at the bottom, that says who it goes to
function target() {
  const q = V.sec === 'needs' && !V.item ? nowCard() : null, at = q ? q.item : V.item, id = at.slice(at.indexOf(':') + 1), c = at.startsWith('chat:') && D.chats.find(x => x.id === id), run = at.startsWith('run:') && D.drive.runs.find(x => x.id === id && x.terminal && !['merged', 'closed'].includes(x.state)), p = one(), about = q ? `Needs you: ${q.title}` : /^(chief|map):/.test(V.item) ? '' : V.item ? `${$('#side header span')?.textContent}: ${$('#side h1')?.textContent}` : viewItem() ? thingName(viewItem()) : '';
  const th = V.item.startsWith('thread:') && threadAt(V.item.slice(7)); if (th) return { about: th.about, other: null, th, use: th.step ? { to: `Step helper, about ${th.about}`, url: '/api/step/ask', data: { id: th.g.id, n: th.step.id, t: th.t } } : null };
  const other = c ? { to: c.name, url: '/api/reply', data: { chat: c.id, seenAt: c.at } } : run ? { to: `the agent on "${run.title}"`, url: '/api/tell', data: { id: run.id } } : sess(SID())?.lead ? { to: `the ${sess(SID()).strategy ? 'strategy' : sess(SID()).name} lead`, url: '/api/lead/ask', data: { p: SID() } } : null;
  return { about, other, use: other && !aside ? other : null };
}
let aside = false, note = '';
function grow() { const i = $('#ask textarea'); i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight + 2, innerHeight * .4) + 'px'; }
$('#ask textarea').addEventListener('input', grow);
/** The chief of staff is answering in the conversation on screen, so the button stops that answer and no other. */
const busyHere = t => { const m = D.chief.messages.find(x => x.busy && x.t === t.th?.t); return !!m && (t.th ? !t.th.fresh && chiefThread(m) === t.th.t : false); };
function drawAsk() {
  const t = target(), busy = busyHere(t), i = $('#ask textarea');
  $('#to').textContent = t.use ? `To: ${t.use.to}` : `To: Chief of staff${t.th && !t.th.fresh ? '' : ', in a new thread'}${t.about ? ', about ' + t.about : ''}`; $('#to').className = t.use && !t.th ? 'chat' : '';
  $('#swap').hidden = !t.other; $('#swap').textContent = t.use ? 'Ask the chief of staff instead' : `Send to ${t.other?.to} instead`;
  i.placeholder = t.th ? t.th.fresh ? 'Ask, or say what to change' : 'Reply in this thread' : t.use ? 'This goes straight to that agent' : 'Ask, change direction, or hand out work';
  $('#ask .go').textContent = busy && !t.use ? 'Stop' : 'Send'; $('#note').textContent = V.th ? '' : note; $('#th [role=status]').textContent = V.th ? note : '';
}
async function post(url, data) { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ade-token': D.token }, body: JSON.stringify(data) }); if (!r.ok) throw new Error(await r.text()); return (await r.json()).done; }
async function act(url, data, b, wait = '') { b.disabled = true; note = wait; drawAsk(); try { const r = await post(url, data); note = typeof r === 'string' ? r : ''; } catch (e) { note = e.message; b.disabled = false; } version = ''; await refresh(); drawAsk(); }
let aim = ''; const aimed = () => { const u = target().use; const x = target().th; return u ? u.url + JSON.stringify(u.data) : 'chief' + (x ? x.t : ''); }; // who the text was written to, so it never lands on another chat or a newer question
$('#ask textarea').addEventListener('input', e => { if (!e.target.value) { aim = note = ''; drawAsk(); } else aim ||= aimed(); });
/** Show a thread that just got a message. */
async function inThread(id) { nextThread = crypto.randomUUID().slice(0, 8); version = ''; getSelection().removeAllRanges(); document.activeElement?.blur(); /* either would hold back the redraw */ await refresh(); const item = 'thread:' + id; if (V.item === item || V.th === id) return; openItem(item); }
async function submit() {
  const i = $('#ask textarea'), t = target(), text = i.value.trim(); note = ''; inTh = false;
  try {
    if (!t.use && busyHere(t)) await post('/api/stop', { t: t.th.t });
    else if (!text) return;
    else if (aim && aim !== aimed()) { aim = aimed(); note = t.use ? `Check who this goes to: ${t.use.to}. Press Send again.` : 'This now goes to the chief of staff. Press Send again.'; return drawAsk(); }
    else if (t.use) { note = 'Sending...'; drawAsk(); const { url, data } = t.use; const r = await post(url, { ...data, text }); note = t.th ? '' : r; i.value = aim = ''; grow(); if (t.th) await inThread(`s:${t.th.g.id}|${t.th.step.id}|${t.th.t}`); if (t.th) i.focus(); }
    else { // always a thread: the one on screen, or a new one about what is on screen
      const item = t.th ? t.th.item : openNow(), name = t.th ? t.th.t : nextThread;
      await post('/api/ask', { text, about: t.about, item, t: name }); i.value = aim = ''; grow(); await inThread('c:' + name); if (!V.th) i.focus();
    }
  } catch (e) { note = e.message; }
  await refresh(); drawAsk();
}

// ---------- a thread beside the thing it is about. Its message box is drawn once, so no redraw can take the cursor or the words.
let roomy = false, shownTh = '', inTh = false, held = null; // roomy: it fills the page. inTh: the last press was in it, so its messages show there. held: where the page was before it opened
const sending = new Set(), names = {}, WAIT = 'Still answering. Send this when it is done.', small = () => matchMedia('(max-width:1100px)').matches, hand = () => matchMedia('(max-width:760px),(hover:none)').matches; // names: what a new thread will be called, so trying again cannot start two
const sayBox = $('#th footer textarea'), sizeTh = () => { sayBox.style.height = 'auto'; sayBox.style.height = Math.min(sayBox.scrollHeight + 2, innerHeight * .25) + 'px'; };
sayBox.addEventListener('input', () => { drafts['th:' + V.th] = sayBox.value; sizeTh(); });
/** The cursor goes to the end of what is written. On a phone only for a new thread, so the keyboard does not cover one being read. */
function focusTh(always) { if (!always && hand() && !V.th.startsWith('new:')) return; sayBox.focus({ preventScroll: true }); sayBox.setSelectionRange(sayBox.value.length, sayBox.value.length); }
function askHere() {
  const e = paneNow(), item = e?.dataset.pane, m = placed[item], of = openNow(); if (m?.busy) return;
  if (m && !(V.th && m.away)) { roomy = false; drawTh(); m.aim = false; compose(item); } else if (V.th && threadAt(V.th)) focusTh(true); else if (of || !$('#ask textarea').offsetParent) openItem('thread:new:c:' + of); else $('#ask textarea').focus();
}
function drawTh() {
  const id = V.th, e = $('#th'), x = id && threadAt(id), turned = !id !== !shownTh, fresh = id !== shownTh, B = $('#thin'), y = B.scrollTop, n = B.querySelectorAll('.turn').length, words = drafts['th:' + id] || '', busy = x && !x.step && busyHere({ th: x }); shownTh = id; if (turned || fresh && inTh || !busy && note === WAIT) note = '';
  document.body.classList.toggle('beside', !!id); document.body.classList.toggle('roomy', !!id && roomy); e.hidden = !id; if (turned) dispatchEvent(new Event('resize')); // diagrams are drawn to fit
  document.querySelectorAll('.threads [data-item^="thread:"]').forEach(c => c.toggleAttribute('aria-current', c.dataset.item === 'thread:' + id)); if (fresh) drawPins(); drawAsk(); if (!id) { B.replaceChildren(); return grow(); }
  const it = ITEM.thread(id, true), L = !x ? [] : x.step ? threads().filter(t => t.item === x.item && t.step === x.step.id) : pageThreads(x.item);
  e.querySelector('header').innerHTML = `<b>${x ? x.to : 'Thread'}</b><span class="acts"><button class="btn" data-room aria-pressed="${roomy}">${roomy ? 'Back to the side' : 'Fill the page'}</button><button class="btn" data-shutth>Close <kbd>Esc</kbd></button></span>`;
  B.innerHTML = (L.length > (x?.fresh ? 0 : 1) ? chipsOf(L, 'new:' + (x.step ? `s:${x.g.id}|${x.step.id}` : 'c:' + x.item)) : '') + it[1] + (!x && words ? `<p>What you had written is kept here.</p><p class="said">${esc(words)}</p><p><button class="btn" data-copy="${esc(words)}">Copy it</button></p>` : '') + (x && !x.fresh ? `<p class="thbar">${threadBar(id)}</p>` : '');
  B.querySelectorAll('.threads button').forEach(c => c.toggleAttribute('aria-current', c.dataset.item === 'thread:' + id));
  e.querySelector('footer').hidden = !x; sayBox.placeholder = x?.fresh ? 'Ask, or say what to change' : 'Reply in this thread'; const go = $('[data-sendth]'); go.textContent = busy ? 'Stop' : 'Send'; go.disabled = sending.has(id);
  const T = B.querySelectorAll('.turn'); B.scrollTop = T.length && (fresh || T.length !== n) ? T[T.length - 1].offsetTop - 8 : fresh ? 0 : y;
  if (fresh) { sayBox.value = words; sizeTh(); focusTh(); showPin(turned); }
}
const mover = box => box.scrollHeight > box.clientHeight + 1 ? box : document.scrollingElement; // on a phone a page scrolls as a whole
/** The marked place stays in sight when the panel takes some of the room. On a small screen, so does the picture or diagram itself when the panel opens. */
function showPin(opening) {
  const low = opening && small() && !roomy, p = paneNow()?.querySelector('.pin[aria-current]') || [...document.querySelectorAll('.pane .mark:not([hidden])')].at(-1), e = p || low && (paneNow() || !max && /^view:[^|]*\|[^|]*\|./.test(threadAt(V.th)?.item) && $('#stage')), box = e ? e.closest('#side, .fit, #page') : null; if (!box) return; const s = box.getBoundingClientRect(), r = e.getBoundingClientRect(), by = mover(box);
  const end = Math.min(s.bottom, innerHeight, small() ? $('#th').getBoundingClientRect().top : innerHeight), top = by !== box ? 8 : s.top + (box.id === 'side' ? 60 : 8);
  if (p) { if (r.top < s.top + 60 || r.bottom > end - 8) p.scrollIntoView({ block: 'center' }); } else if (Math.min(r.bottom, end) - Math.max(r.top, top) < Math.min(r.height, end - top) - 8) by.scrollTop += r.top - top;
  return true;
}
/** Open, switch or close the panel and nothing else. What was at the top of the page stays there, though the page got narrower or wider. */
function turn(old) {
  const s = V.item ? $('#side') : $('#page'), y = s.scrollTop, top = s.getBoundingClientRect().top + (V.item ? 60 : 0), leaf = y && [...s.querySelectorAll('#inside *, #body *')].find(e => { const r = e.getBoundingClientRect(); return !e.children.length && r.height && r.bottom > top; }), e = leaf && leaf.closest('svg')?.parentElement || leaf /* a diagram is drawn again */, a = e && e.getBoundingClientRect(), key = bareUrl(urlOf(V)), by = mover(s), was = by.scrollTop; let seen = false;
  drawTh(); if (!old !== !V.th) {
    const b = e?.isConnected && e.getBoundingClientRect(); if (!V.th && held?.key === key && held.now === was) by.scrollTop = held.y; else if (b) s.scrollTop = y + b.top - (a.top > top ? a.top : top - (top - a.top) / a.height * b.height);
    seen = showPin(!!V.th); held = V.th ? { key, y: was, now: by.scrollTop } : null;
  }
  const L = [...document.querySelectorAll(`[data-item="${CSS.escape('thread:' + (V.th || old))}"]`)].filter(x => x.offsetParent && !x.closest('#th')), from = L.at(-1); if (!V.th) from?.focus({ preventScroll: true }); else if (small() && !old && !seen && L.every(x => x.getBoundingClientRect().bottom > $('#th').getBoundingClientRect().top)) from?.scrollIntoView({ block: 'nearest' }); // the panel came up over what was pressed
}
async function sendTh(say = '', typed = false) {
  const id = V.th, x = threadAt(id), text = say || sayBox.value.trim(); if (!x || sending.has(id)) return; note = ''; inTh = true; if (document.activeElement !== sayBox) focusTh(!say); // before the button is disabled, or the next words typed go nowhere
  const stop = !x.step && busyHere({ th: x }), t = x.fresh ? names[id] ||= crypto.randomUUID().slice(0, 8) : x.t, real = x.step ? `s:${x.g.id}|${x.step.id}|${t}` : 'c:' + t, k = 'th:' + id; if (stop && typed) note = WAIT; if (stop ? typed : !text) return drawAsk();
  const raw = sayBox.value; sending.add(id); note = stop ? '' : 'Sending...'; drawAsk(); drawTh(); let bad = '';
  try { await (stop ? post('/api/stop', { t }) : x.step ? post('/api/step/ask', { id: x.g.id, n: x.step.id, t, text }) : post('/api/ask', { text, about: x.about, item: x.item, t })); } catch (e) { bad = /app restarted/.test(e.message) ? `The app restarted.${stop ? '' : ' Press Send again.'}` : e.message; }
  version = ''; await refresh(true); sending.delete(id);
  if (bad && !(x.fresh && threadAt(real))) { if (V.th !== id) return toast(`Your message about "${x.about || 'this'}" was not sent, and is kept in its thread. ${bad}`); note = bad; drawAsk(); return drawTh(); } // for a new thread, only the reply may have been lost
  if (V.th === id) note = ''; if (!stop) { const has = drafts[k] || '', left = !say && has.startsWith(raw) ? has.slice(raw.length).trimStart() : has; /* what was typed meanwhile */ delete drafts[k]; delete names[id]; if (left) drafts['th:' + real] = left; if (V.th === id) { sayBox.value = left || ''; sizeTh(); } }
  drawAsk(); if (V.th === id) real === id ? drawTh() : go({ th: real }, history.state, true);
  if (!bad && updated) { await refresh(); toast('Sent. The app was updated, so reload this page to see the answer.'); } // it reloads by itself when nothing else is half written
}
for (const on of ['resize', 'scroll']) visualViewport?.addEventListener(on, () => { const v = visualViewport, kb = (v.scale === 1 ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0) + 'px'; if (document.body.style.getPropertyValue('--kb') !== kb) { document.body.style.setProperty('--kb', kb); if (V.th) showPin(); } }); // the phone's keyboard pushes the panel up

function menu() {
  const item = p => { const C = D.chats.filter(c => c.p === p.id), R = D.drive.runs.filter(r => r.p === p.id), a = wantsLaunch(p.id) || D.guides.some(g => g.p === p.id && !g.sent && !laterOf(g)) || C.some(c => c.state === 'Asks you' && !chatLater(c)) || R.some(r => NEEDS.includes(r.state)), w = C.some(c => c.state === 'Working') || R.some(r => ['starting', 'working'].includes(r.state)); return `<button data-p="${esc(p.id)}" ${p.id === V.p ? 'aria-current="true"' : ''}>${tile(p.id)}<span>${esc(p.name)}</span>${a ? '<i class="dot w" title="Needs you"></i>' : w ? '<i class="dot" title="Working"></i>' : ''}</button>`; };
  const alone = D.products.filter(p => !p.company), old = alone.filter(quiet);
  return alone.filter(p => !quiet(p)).map(item).join('') + Object.entries(D.companies).map(([id, name]) => `<button class="co" data-p="${esc(id)}" ${id === V.p ? 'aria-current="true"' : ''}>${esc(name)}</button>${D.products.filter(p => p.company === id).map(item).join('')}`).join('') + (old.length ? `<p class="co">Quiet</p>${old.map(item).join('')}` : '');
}

// ---------- drawing. A redraw never moves the page under the person.
let place = '', beside = '';
function draw() {
  if (!D) return;
  if (V.p && !pn(V.p)) { V.p = ''; V.sec = secIn(V.sec, ''); }
  const now = document.activeElement, writing = now?.dataset.draft && [now.dataset.draft, now.selectionStart, now.selectionEnd], focused = document.activeElement?.matches('#side .pane'), typing = now?.id === 'decq' && [now.selectionStart, now.selectionEnd]; pin(); const pg = $('#page'), sd = $('#side'), at = V.sec + V.p + V.f, y = at === place ? pg.scrollTop : 0, was = beside, sy = was === V.item ? sd.scrollTop : spot[V.item] || 0;
  const title = s => s[0] === 'today' && V.p ? s[2] : s[1], s = SECTIONS.find(x => x[0] === V.sec);
  $('#tabs').innerHTML = tabsFor(V.p).map(x => `<button data-go="${x[0]}" ${x === s ? 'aria-current="page"' : ''}>${title(x)}${x[0] === 'needs' && waiting().length ? `<i>${waiting().length}</i>` : x[0] === 'agents' && D.atWork ? `<i class="go2">${D.atWork}</i>` : ''}</button>`).join('');
  $('#menu').innerHTML = `<button data-p="" ${V.p ? '' : 'aria-current="true"'}>Chief of staff</button><hr>` + menu();
  $('#where').innerHTML = `<span>${V.p ? esc(pn(V.p)) : 'Chief of staff'}</span><span>/</span><b>${title(s)}</b>${viewItem() && V.sec !== 'needs' ? `<span class="askbar">${askBar(viewItem())}</span>` : ''}`;
  document.body.classList.toggle('queue', V.sec === 'needs'); document.body.classList.toggle('crew', V.sec === 'agents'); document.body.classList.toggle('calm', ['needs', 'agents', 'today', 'direction', 'decisions', 'work', 'system', 'product', 'knowledge'].includes(V.sec));
  document.body.classList.toggle('full', V.sec === 'system' || V.sec === 'product');
  document.title = `${title(s)}, ${V.p ? pn(V.p) : 'Chief of staff'}`;
  pg.innerHTML = '<nav id="toc" aria-label="On this page"></nav><div id="body">' + D.problems.map(x => `<p class="warn">${esc(x.source)} could not be read: ${esc(x.text)}</p>`).join('') + PAGE[V.sec]() + '</div>';
  const n = V.item.indexOf(':'), it = V.item && ITEM[V.item.slice(0, n)]?.(V.item.slice(n + 1));
  const tk = V.big && it && (V.item.startsWith('chat:') ? D.chats.find(c => c.id === V.item.slice(5)) : sess(SID()) && leadChat(sess(SID()))), who = tk && (sess(SID()) ? `${sess(SID()).name} lead` : tk.name); if (tk) it[1] = talk(tk, who);
  const cid = tk?.id || /^(chat|past):/.test(V.item) && V.item.slice(5).split('|')[0], made = cid ? decided().L.filter(x => x.chats.some(c => c.id === cid)) : []; if (it && made.length) it[1] += `<div class="talkabout">${decsIn(made)}${made.map(decRow).join('')}</div>`;
  if (it && !/^(chief|thread|trace|map):/.test(V.item)) it[1] += `<div class="talkabout"><h3>Threads with the chief of staff about this</h3>${chiefChips(V.item)}</div>`; const askTop = it && !/^(chief|thread|trace|map):/.test(V.item) ? askBar(V.item) : it && /^thread:[cs]:/.test(V.item) ? threadBar(V.item.slice(7)) : '';
  sd.hidden = !it; document.body.classList.toggle('open', !!it && !isFocus()); document.body.classList.toggle('big', !!it && V.big); document.body.classList.toggle('steps', !!it && V.item.startsWith('guide:')); document.body.classList.toggle('mapped', !!it && V.item.startsWith('map:'));
  sd.innerHTML = it ? `<header><span>${esc(it[0])}</span><span class="acts">${askTop}${chatOf(V.item) ? `<button class="btn" data-termchat="${esc(chatOf(V.item).id)}" data-name="${esc(chatOf(V.item).name)}">Terminal</button>` : ''}${tk ? `<em class="pill ${TONE[tk.state] || ''}">${tk.state}</em>` : ''}${isFocus() ? (L => { const i = L.indexOf(V.item); return L.length > 1 && i >= 0 ? `<span class="steps2"><button class="btn" data-step="-1" aria-label="Previous" ${i ? '' : 'disabled'}>‹</button>${i + 1} of ${L.length}<button class="btn" data-step="1" aria-label="Next" ${i < L.length - 1 ? '' : 'disabled'}>›</button></span>` : ''; })(neighbours()) : `<button class="btn" data-big="${V.big ? '' : 1}">${V.big ? 'Back to the side' : 'Full width'}</button>`}<button class="btn" data-shut>${isFocus() ? 'Back <kbd>Esc</kbd>' : 'Close'}</button></span></header><nav class="toc2" aria-label="In this item"></nav><div id="inside">${it[1]}</div>` : '';
  const w = way(), first = [w, ...(function* () { for (let u = w.up; u; u = u.up) yield u; })()].at(-1).from; onScreen = { trail: w.trail, from: w.from };
  $('#trail').hidden = !(it && isFocus()); $('#trail').innerHTML = it && isFocus() ? [{ title: `${V.p ? pn(V.p) : 'Chief of staff'} / ${title(s)}`, sub: first }, ...w.trail].map((x, i, L) => `<button data-edge="${i - 1}" data-deep="${Math.min(L.length - i, 4)}"><i>↩</i><b>${esc(x.title)}</b>${x.sub ? `<span>${esc(x.sub)}</span>` : ''}</button>`).join('') : '';
  if (V.sec === 'needs') { $('#toc').hidden = false; $('#toc').setAttribute('aria-label', 'What needs you'); $('#toc').innerHTML = queue(); } else toc($('#toc'), $('#body')); if (it && (V.big || V.item !== 'chief:')) { const nav = sd.querySelector('nav'); if (V.item.startsWith('thread:')) { nav.hidden = false; nav.setAttribute('aria-label', 'Threads'); nav.innerHTML = threadNav(V.item.slice(7)); } else toc(nav, sd); } here();
  drawAsk(); mount(); drawMax(); drawPins(); screens(); openPapers(); term.list(D.terms);
  document.querySelectorAll('[data-w]').forEach(e => { e.style.width = e.dataset.w + '%'; });
  if (typing && $('#decq')) { $('#decq').focus({ preventScroll: true }); $('#decq').setSelectionRange(...typing); }
  pg.scrollTop = y; sd.scrollTop = sy; if (beside === V.item && focused) $('#side .pane')?.focus({ preventScroll: true }); place = at; beside = V.item; if (seek) drawPins(); if (was !== V.item && V.item.startsWith('thread:new:')) $('#ask textarea').focus(); drawTh(); redraft(); if (writing && !now.isConnected) { const i = $(`[data-draft="${CSS.escape(writing[0])}"]`); i?.focus({ preventScroll: true }); i?.setSelectionRange?.(writing[1], writing[2]); }
  const T = sd.querySelectorAll('.turn'), lk = V.big && T.length ? V.item + (tk ? talks[tk.id].L.length : T.length) : ''; if (lk && lk !== landed) (sd.querySelector('.turn.this') || T[T.length - 1]).scrollIntoView({ block: 'start' }); landed = lk; grow();
  if (jump) { marks.find(([h]) => h.firstChild.textContent === jump)?.[1].click(); jump = ''; }
}
addEventListener('popstate', move);
const term = makePanel({ post, token: () => D.token, nonce: () => D.styleKey, onChange: () => { $('#terms').setAttribute('aria-pressed', term.open); } });
function toast(text) { const e = D.edits.log.at(-1); $('#toast')?.remove(); if (!text && !e) return; const box = document.createElement('div'); box.id = 'toast'; box.setAttribute('role', 'status'); box.innerHTML = text ? esc(text) : changeRow(e); document.body.append(box); setTimeout(() => box.remove(), 8000); }
function ring(html, ms) { $('#toast')?.remove(); const box = document.createElement('div'); box.id = 'toast'; box.setAttribute('role', 'status'); box.innerHTML = html; document.body.append(box); setTimeout(() => box.remove(), ms); }
/** Copy a text, or say that the browser refused. */
const copy = async (text, w = window, tell = toast) => { try { await w.navigator.clipboard.writeText(text); return true; } catch { tell('The browser could not copy that. Select it and copy it yourself.'); return false; } };
/** Send the chosen answer to the chat that asked. It can be taken back for a few seconds. */
async function reply(n) {
  const x = nowCard(); if (!x?.c || !x.item.startsWith('chat:') || Date.now() - inView.at < 700) return; /* a second press must not answer the card that came up after the first */ const text = n >= 0 ? x.c.asks[0]?.options[n]?.label : words(x); if (!text) return; inView.at = Date.now();
  try { await post('/api/inbox/answer', { id: x.item, text, seenAt: x.at }); ring(`<span>Sending to ${esc(x.sub)}: ${esc(text.replace(/\n/g, ', '))}</span><button class="btn" data-unsend="${esc(x.item)}">Undo</button>`, 6000); go({ f: '' }, null, true); } catch (e) { toast(e.message); }
  version = ''; await refresh();
}
/** After a move, ask what to learn from it. Saying nothing is fine. */
function why(x, y, by) {
  const a = by < 0 ? x : y, b = by < 0 ? y : x, A = pn(a.p), B = pn(b.p), T = a.c?.label || a.title, U = b.c?.label || b.title;
  ring(`<span>Moved ${by < 0 ? 'up' : 'down'}. Why?</span>${A && B && A !== B ? `<button class="btn" data-learn="${esc(`${A} matters more than ${B}.`)}">${esc(A)} matters more</button>` : ''}<button class="btn" data-learn="${esc(`Things like "${T}" come before things like "${U}".`)}">This kind comes first</button><button class="btn" data-learn="">Just this once</button>`, 12000);
}
async function openTerm(url, data, b, name) { b.disabled = true; try { const t = await post(url, data); version = ''; await refresh(); term.show(t, name); } catch (e) { note = e.message; drawAsk(); $('#note').textContent = note; } b.disabled = false; }
// Following a step's link opens the site in a tab and keeps that step in a small window on top of it. The browser owns that window, so nothing here has to track the site.
let floating = null; // { win, id: the checklist, n: the step }
function drawFloat(bad = '') {
  const F = floating; if (!F) return; const g = D.guides.find(x => x.id === F.id), i = g ? g.steps.findIndex(s => s.id === F.n) : -1, s = g?.steps[i], b = F.win.document.body; if (!g) return F.win.close();
  const box = document.createElement('template'); if (s && !s.done && !s.later) { box.innerHTML = ITEM.guide(g.id)[1]; const one = box.content.querySelectorAll('.gs')[i].querySelector('h2').parentElement; one.querySelectorAll('button:not([data-copy]),.talkabout,.qr,textarea,label,.ticks,.picks,[data-paper]').forEach(x => x.remove()); box.innerHTML = one.innerHTML; }
  const asks = s?.blocks?.some(isAsk), html = `<p class="m">Step ${i + 1} of ${g.steps.length}</p>${box.innerHTML || '<h2>Nothing more to do here</h2>'}${bad ? `<p class="warn">${esc(bad)}</p>` : ''}<p>${box.innerHTML && !asks ? '<button class="btn main" data-fdone>Done, next step</button>' : ''}<button class="btn ${asks || !box.innerHTML ? 'main' : ''}" data-fback>${asks ? 'Answer in the ADE' : 'Back to the ADE'}</button></p>`;
  if (F.html !== html) { F.html = html; b.innerHTML = `<main class="guide">${html}</main>`; }
}
async function floatStep(id, n) {
  if (floating) { floating.n = n; floating.id = id; return drawFloat(); }
  const win = await documentPictureInPicture.requestWindow({ width: 400, height: 460 }).catch(() => null); if (!win) return; const doc = win.document, css = new win.CSSStyleSheet(); // the site still opens when this window cannot
  css.replaceSync([...document.styleSheets].filter(s => s.href?.endsWith('/style.css')).flatMap(s => [...s.cssRules].map(r => r.cssText)).join('\n')); doc.adoptedStyleSheets = [css]; doc.title = 'Step'; doc.documentElement.lang = 'en'; doc.body.className = 'float'; floating = { win, id, n }; win.addEventListener('pagehide', () => { floating = null; });
  doc.addEventListener('click', async e => {
    const c = e.target.closest('code'), b = e.target.closest('button');
    if (b?.dataset.copy || c && !c.closest('a')) { const at = b || c, old = at.textContent; if (!await copy(b ? b.dataset.copy : old, win, drawFloat)) return; if (!b) { c.classList.add('got'); setTimeout(() => c.classList.remove('got'), 1200); } else { b.textContent = 'Copied'; setTimeout(() => { b.textContent = old; }, 1200); } }
    else if (b && 'fback' in b.dataset) { window.focus(); win.close(); }
    else if (b && 'fdone' in b.dataset) { const F = floating; b.disabled = true; try { await post('/api/edit', { tool: 'change_step', args: { step: F.n, done: true } }); version = ''; getSelection().removeAllRanges(); document.activeElement?.blur(); /* either would hold back the redraw */ await refresh(); const L = D.guides.find(x => x.id === F.id)?.steps || [], i = L.findIndex(s => s.id === F.n), open = s => !s.done && !s.later; F.n = (L.slice(i + 1).find(open) || L.find(open))?.id || F.n; drawFloat(); } catch (x) { F.html = ''; drawFloat(x.message); } }
  });
  drawFloat();
}
document.addEventListener('click', e => {
  const a = e.target.closest('.guide .gs a[href^="https://"]'), sec = a?.closest('.gs'), g = sec && V.item?.startsWith('guide:') && D.guides.find(x => 'guide:' + x.id === V.item), s = g?.steps[[...document.querySelectorAll('.guide .gs')].indexOf(sec)];
  if (s && !s.done && !s.later && 'documentPictureInPicture' in window) floatStep(g.id, s.id); // the link itself still opens as usual
  const c = e.target.closest('.guide code');
  if (c && !c.closest('a') && getSelection().isCollapsed) copy(c.textContent).then(ok => ok && ring('<span>Copied</span>', 1500));
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  inTh = !!b.closest('#th');
  if (b.id === 'find') find();
  else if ('sendth' in d) sendTh();
  else if ('shutth' in d) closeTh();
  else if ('room' in d) { roomy = !roomy; drawTh(); focusTh(); }
  else if (inTh && 'say' in d) sendTh(d.say);
  else if (inTh && 'answer' in d) { const i = $('#th footer textarea'); i.value = drafts['th:' + V.th] = d.answer; focusTh(true); note = 'Press Send to answer.'; drawAsk(); }
  else if ('sendpin' in d) sendPin(d.sendpin);
  else if ('cancelpin' in d) { unmark(d.cancelpin); if (!paneNow()) leave(); }
  else if ('topin' in d) { const of = D.chief.pins[d.topin].item; roomy = false; seek = d.topin; if (paneNow()?.dataset.pane === of) { drawTh(); drawPins(); } else openItem(of, b); }
  else if ('item' in d) { shut(); openItem(d.item, b); }
  else if ('card' in d) { shut(); go({ sec: 'needs', p: '', item: '', f: encodeURIComponent(d.card) }); }
  else if ('reply' in d) reply(d.reply === '' ? -1 : +d.reply);
  else if ('choose' in d) { const x = nowCard(), [k, n] = d.choose.split(':'); (chosen[ofCard(x)] ||= {})[k] = +n; draw(); }
  else if ('unsend' in d) { $('#toast')?.remove(); try { await post('/api/inbox/unsend', { id: d.unsend }); go({ f: encodeURIComponent(d.unsend) }, null, true); } catch (x) { toast(x.message); } version = ''; await refresh(); }
  else if ('move' in d) { const L = ranked().map(x => x.item), W = waiting(), i = W.findIndex(x => x.item === d.of), x = W[i], y = W[i + +d.move]; if (!y) return; const a = L.indexOf(x.item), z = L.indexOf(y.item); [L[a], L[z]] = [L[z], L[a]]; go({ f: encodeURIComponent(nowCard().item) }, null, true); await act('/api/inbox/move', { id: d.of, order: L }, b); why(x, y, +d.move); }
  else if ('learn' in d) { $('#toast')?.remove(); if (d.learn) { await act('/api/inbox/learn', { text: d.learn }, b); toast('Remembered. You can remove it under Knowledge.'); } }
  else if ('forget' in d) await act('/api/inbox/forget', { id: d.forget }, b);
  else if ('putback' in d) await act('/api/inbox/back', { id: d.putback }, b);
  else if ('edge' in d) backTo(+d.edge);
  else if ('step' in d && d.step && !d.edittool) step(+d.step);
  else if ('go' in d) { jump = d.to || ''; go({ sec: d.go, p: d.p ?? V.p, item: '', f: '' }); }
  else if ('p' in d) { shut(); go({ p: d.p, item: '', f: '' }); } // changing product keeps the section
  else if ('f' in d) go({ f: d.f });
  else if ('ms' in d) { openMs[d.ms] = !d.o; draw(); }
  else if ('more' in d) { more++; draw(); }
  else if ('closethread' in d) { await act('/api/thread', { t: d.closethread, done: !!d.done }, b); if (d.done && !note) V.th ? closeTh() : leave(); }
  else if ('say' in d) { const i = $('#ask textarea'), was = [i.value, aim], hid = V.th; i.value = d.say; if (hid) aim = ''; aside = true; await submit(); if (hid) { [i.value, aim] = was; } }
  else if ('fill' in d) toAsk(d.fill);
  else if ('act' in d || 'drop' in d) { const id = d.act || d.drop; b.disabled = true; try { await post('/api/act', { id, send: !!d.act, text: $(`[data-draft="${id}"]`)?.value }); } catch (x) { note = x.message; } delete drafts[id]; await refresh(); }
  else if ('edittool' in d) { await act('/api/edit', { tool: d.edittool, args: JSON.parse(d.args) }, b); if (note) return; if ('close' in d) leave(); else if ('next' in d) document.querySelector('.gs:not(.done)')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); toast(); }
  else if ('lift' in d) await act('/api/hold', { p: d.of, feature: d.lift, on: false }, b);
  else if ('hold' in d) await act('/api/hold', { p: d.of, feature: d.hold, on: true, why: 'You asked to be checked with first' }, b);
  else if ('undo' in d) { await act('/api/undo', { id: d.undo }, b); $('#toast')?.remove(); if (note) toast(note); }
  else if ('savedecision' in d) { const text = $('#side .edit textarea').value; editing = ''; delete drafts['d' + d.savedecision]; document.activeElement?.blur(); await act('/api/edit', { tool: 'change_decision', args: { decision: d.savedecision, text } }, b); toast(); }
  else if ('sendstep' in d) { const k = `${d.n}:m${d.sendstep}`, text = document.querySelector(`[data-draft="${k}"]`).value; document.activeElement?.blur(); delete drafts[k]; await act('/api/step/send', { id: d.id, n: d.n, k: +d.sendstep, text }, b); if (note) toast(note); }
  else if ('cmd' in d) await openTerm('/api/step/run', { id: d.id, n: d.n, i: +d.cmd }, b);
  else if (b.id === 'terms') { if (term.open) term.hide(); else { const t = D.terms.findLast(x => x.p === V.p) || (V.p ? null : D.terms.at(-1)); if (t) term.show(t.t); else await openTerm('/api/term/open', { p: V.p }, b); } }
  else if ('term' in d) term.show(d.term);
  else if ('termchat' in d) await openTerm('/api/term/chat', { chat: d.termchat }, b, d.name);
  else if ('termnew' in d) await openTerm('/api/term/open', { p: V.p }, b);
  else if ('termtab' in d) term.show(d.termtab);
  else if ('termclose' in d) { const at = d.termclose === term.at; if (!d.guest) await post('/api/term/close', { t: d.termclose }).catch(x => { note = x.message; }); version = ''; await refresh(); if (at) { const t = D.terms.at(-1); if (t) term.show(t.t); else term.hide(); } }
  else if ('termtall' in d) term.tall();
  else if ('termhide' in d) term.hide();
  else if ('pick' in d) { const [n, k, v] = d.pick.split(':'); await act('/api/step/value', { id: d.id, n, k: +k, v: +v }, b); }
  else if ('check' in d) { const [n, k, i] = d.check.split(':'), s = D.guides.find(g => g.id === d.id).steps.find(x => x.id === n), v = [...(s.values?.[k] || [])]; v[+i] = !v[+i]; await act('/api/step/value', { id: d.id, n, k: +k, v: Array.from(v, x => x === true) }, b); }
  else if ('answerstep' in d) { const values = Object.fromEntries([...document.querySelectorAll(`[data-value^="${d.n}:"]`)].map(t => [t.dataset.value.split(':')[1], t.value])); document.activeElement?.blur(); await act('/api/step/answer', { id: d.id, n: d.n, values }, b); if (note) toast(note); }
  else if ('askstep' in d) { const k = d.id + ':' + d.n, text = d.askstep || drafts[k] || ''; if (text.trim()) { delete drafts[k]; document.activeElement?.blur(); await act('/api/step/ask', { id: d.id, n: d.n, text }, b); } }
  else if ('tellagent' in d) { const text = document.querySelector(`[data-draft="${d.tellagent}:tell"]`).value; if (/_{3}/.test(text)) { b.textContent = 'Fill in the blank first'; return; } document.activeElement?.blur(); await act('/api/steps/finish', { id: d.tellagent, text }, b); if (note) b.textContent = note; }
  else if ('dropsteps' in d) { if (d.sure) { await act('/api/steps/drop', { id: d.dropsteps }, b); leave(); } else { d.sure = 1; b.textContent = 'Press again to remove them'; } }
  else if ('zoom' in d) { const s = max ? wide : stage; if (+d.zoom) s?.zoom(+d.zoom); else s?.reset(); }
  else if ('max' in d) { max = d.max; maxed = ''; drawMax(); $('#max button[data-max]')?.focus(); }
  else if ('source' in d) { b.disabled = true; try { toast(`Opened ${await post('/api/source', { p: d.of, f: d.source })}`); } catch (x) { toast(x.message); } b.disabled = false; }
  else if ('edit' in d) { editing = d.edit; draw(); $('#side .edit textarea')?.focus(); }
  else if ('save' in d) { const t = $('#side .edit textarea').value; await act('/api/set', { p: SID(), [d.save]: t }, b); editing = ''; for (const k in drafts) if (!/^(th|pin):/.test(k)) delete drafts[k]; draw(); }
  else if ('on' in d) await act('/api/set', { p: SID(), on: !!d.on }, b);
  else if ('next' in d && !d.edittool) await act('/api/next', { p: SID() }, b, 'Starting an agent. This takes up to a minute...');
  else if ('run' in d) await act('/api/' + d.run, { id: d.id }, b, d.run === 'drop' ? '' : 'Working on it. This takes up to a minute...');
  else if ('key' in d) { try { await post('/api/key', { id: d.id, key: d.key }); } catch (x) { note = x.message; drawAsk(); } setTimeout(screens, 400); }
  else if ('add' in d) { adding = !!d.add; for (const k in drafts) if (k.startsWith('new:')) delete drafts[k]; draw(); $('#newproject input')?.focus(); }
  else if ('create' in d) { b.disabled = true; try { const id = await post('/api/project', { p: V.p, name: $('#newproject input').value, goal: $('#newproject textarea').value, milestone: $('#newms')?.value || '' }); adding = false; for (const k in drafts) if (!/^(th|pin):/.test(k)) delete drafts[k]; version = ''; document.activeElement?.blur(); await refresh(); go({ item: 'session:' + id }); } catch (x) { note = x.message; b.disabled = false; drawAsk(); } }
  else if ('endproject' in d) { if (d.sure) { await act('/api/project/end', { p: SID() }, b); leave(); } else { d.sure = 1; b.textContent = 'Press again to end it'; } }
  else if ('makelead' in d) await act('/api/lead', { p: SID(), chat: d.makelead }, b);
  else if ('newlead' in d) await act('/api/lead', { p: SID(), agent: picking['lead:' + SID()] || 'claude|opus' }, b, 'Starting the lead...');
  else if ('brief' in d) { await act('/api/lead', { p: SID(), introduce: true }, b); if (!note) { note = 'Told the lead.'; drawAsk(); } }
  else if ('unlead' in d) await act('/api/lead', { p: SID() }, b);
  else if ('fix' in d) await act('/api/fix', { p: d.of, n: +d.fix }, b, 'Starting an agent. This takes up to a minute...');
  else if ('merge' in d) { if (d.sure) await act('/api/merge', { p: d.of, n: +d.merge }, b, 'Merging...'); else { d.sure = 1; b.textContent = 'Press again to merge'; } }
  else if ('launch' in d) { launching = d.launch; for (const k of ['line', 'page']) delete cardAt[cardKey(launching, k, '')]; delete launchErr[launching]; b.disabled = true; b.textContent = 'Checking...'; await readPlan(launching, true); }
  else if ('launchgo' in d) await launchNow(b, d);
  else if ('launchshut' in d) { const id = launching; launching = ''; paintLaunch(id); }
  else if ('launchno' in d) { await act('/api/launch/drop', { id: d.launchno }, b); if (V.item.startsWith('launch:')) leave(); }
  else if (b.id === 'swap') { aside = !aside; note = ''; drawAsk(); }
  else if (b.matches('#ask .go')) submit();
  else if ('shut' in d) V.th ? closeTh() : leave();
  else if ('big' in d) { landed = ''; back = 4; go({ big: !!d.big }); }
  else if ('back' in d) { const s = $('#side'), h = s.scrollHeight; back += 8; draw(); s.scrollTop += s.scrollHeight - h; }
  else if ('answer' in d) toAsk(d.answer, 'Press Send to answer.');
  else if ('copy' in d) { if (await copy(d.copy)) b.textContent = 'Copied'; }
});

// ---------- find anything
let hits = [], pick = 0;
const things = () => [...D.products.map(p => ['', p.name, 'Product', p.about, p.id]), ['chief:', 'Your threads with the chief of staff', 'Chat', D.chief.messages.map(m => m.ask + ' ' + m.text).join(' '), ''], ['map:' + mapOf(), 'How sessions, threads and topics connect', 'Map', 'graph map debug', ''], ...threads().map(t => ['thread:' + t.id, t.title, 'Thread, ' + day(t.at), t.about, t.p]), ...D.chats.map(c => ['chat:' + c.id, c.name, 'Open chat', c.asked + ' ' + c.said, c.p]), ...D.topics.map(t => ['topic:' + t.id, t.name, 'Topic, ' + day(t.at), t.outcome + ' ' + (past?.topics.get(t.id)?.threads || []).map(h => h.title + ' ' + h.summary + ' ' + h.points.join(' ')).join(' '), t.p]), ...decided().L.map(x => [x.item, x.say, `${stillHolds(x) ? 'Decision' : 'Decision that no longer holds'}, ${day(x.at)}`, x.id, x.p]), ...D.products.flatMap(p => p.useCases.map(c => [`case:${p.id}|${c.id}`, c.title, 'Feature', c.statement, p.id]))];
const shut = () => { $('#finder').hidden = true; };
function find() { if (!D) return; needPast(); $('#finder').hidden = false; $('#finder').innerHTML = '<div role="dialog" aria-label="Find anything"><input aria-label="Find anything" placeholder="Find a chat, topic, decision or feature"><ul></ul></div>'; $('#finder input').focus(); look(''); }
function look(q) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean), W = w.length ? [] : waiting(); if (W.length) { hits = W.map(x => [x.item, x.title, '', '', x.p, x]); pick = 0; return list(); }
  const all = things(), T = inText(q.trim()), has = (s, x) => s.toLowerCase().includes(x);
  hits = (w.length ? all.filter(t => T.has(t[0]) || w.every(x => has(t[1], x) || has(t[3], x) || has(pn(t[4]), x))).sort((a, b) => w.filter(x => has(b[1], x)).length - w.filter(x => has(a[1], x)).length) : all).slice(0, 40); pick = 0; list();
}
const list = () => { $('#finder ul').innerHTML = (hits[0]?.[5] ? `<li class="head">Waiting for you<i>${hits.length}</i></li>` : '') + hits.map((t, n) => t[5] ? `<li>${waitRow(t[5], `data-hit="${n}" class="line ${n === pick ? 'sel' : ''}"`, true)}</li>` : `<li><button data-hit="${n}" class="${n === pick ? 'sel' : ''}"><span>${esc(t[1])}</span><small>${esc(t[2] === 'Product' ? '' : pn(t[4]))} ${t[2]}</small></button></li>`).join('') || '<li class="none">Nothing matches.</li>'; $('#finder .sel')?.scrollIntoView({ block: 'nearest' }); };
const choose = n => { const t = hits[n]; if (!t) return; shut(); if (t[5]) go({ sec: 'needs', p: '', item: '', f: encodeURIComponent(t[0]) }); else if (t[0]) openItem(t[0]); else go({ sec: 'today', p: t[4], item: '', f: '' }); };
$('#finder').addEventListener('input', e => look(e.target.value));
$('#finder').addEventListener('click', e => { const b = e.target.closest('[data-hit]'); if (b) choose(+b.dataset.hit); else if (e.target.id === 'finder') shut(); });
document.addEventListener('keydown', e => {
  const up = !$('#finder').hidden;
  if (e.ctrlKey && e.key === '`') { e.preventDefault(); return $('#terms').click(); }
  if (e.target.closest?.('#term')) return; // keys belong to the terminal
  if (e.key === 'Escape' && e.isComposing) return; // it closes the keyboard's own suggestions
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); up ? shut() : find(); }
  else if (!up && pinKey(e)) return;
  else if (!up && e.key.toLowerCase() === 'a' && D && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !e.isComposing && !e.target.closest?.('input, textarea, select, [contenteditable]')) { e.preventDefault(); askHere(); }
  else if (e.key === 'Escape' && !up && !e.target.closest?.('#th') && (drag?.moved || (m => m && !m.away)(placed[paneNow()?.dataset.pane]))) { if (drag?.moved) drop(true); else if (!placed[paneNow().dataset.pane].busy) putAway(paneNow().dataset.pane); }
  else if (e.key === 'Escape' && !up && V.th) closeTh();
  else if (e.key === 'Escape' && !up && max) { max = ''; drawMax(); }
  else if (e.key === 'Escape') up ? shut() : V.item && (isFocus() ? leave() : go(V.big ? { big: false } : { item: '' }));
  else if (up && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); pick = Math.max(0, Math.min(hits.length - 1, pick + (e.key === 'ArrowDown' ? 1 : -1))); list(); }
  else if (!up && V.sec === 'needs' && !V.item && !max && !roomy && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.repeat && !e.target.closest?.('input, textarea, select, button, a, [contenteditable]') && /^(Enter|[1-9]|Arrow(Left|Right))$/.test(e.key)) {
    const x = nowCard(), A = x?.c?.put === 'decide' && x.item.startsWith('chat:') ? x.c.asks : [], L = waiting(), to = L[L.findIndex(y => y.item === x?.item) + (e.key === 'ArrowLeft' ? -1 : 1)];
    if (e.key.startsWith('Arrow')) to && go({ f: encodeURIComponent(to.item) }, null, true); else if (e.key === 'Enter') A.length === 1 ? A[0].best >= 0 && reply(A[0].best) : A.length && reply(-1); else if (A.length === 1) reply(+e.key - 1);
  }
  else if (up && e.key === 'Enter') { e.preventDefault(); choose(pick); }
  else if (!up && isFocus() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.target.closest?.('input, textarea, select, [contenteditable]')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
});

// ---------- keep it fresh: redraw only when something changed, and never while text is selected or a draft is being typed
const drafts = {}, redraft = () => document.querySelectorAll('[data-draft]').forEach(t => { if (drafts[t.dataset.draft] !== undefined) t.value = drafts[t.dataset.draft]; });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.value) { const [n, k] = t.dataset.value.split(':'); post('/api/step/value', { id: t.dataset.id, n, k: +k, v: t.value }).catch(() => {}); } });
document.addEventListener('input', e => { if (e.target.id === 'decq') { V.f = decView()[0] + (e.target.value.trim() ? '|' + encodeURIComponent(e.target.value) : ''); more = 1; history.replaceState(history.state, '', urlOf(V)); for (const b of document.querySelectorAll('.decbar [data-f]')) b.dataset.f = b.dataset.f.split('|')[0] + (V.f.includes('|') ? V.f.slice(V.f.indexOf('|')) : ''); drawDecs(); } });
document.addEventListener('input', e => { if (e.target.dataset.draft) drafts[e.target.dataset.draft] = e.target.value; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches('.pinbox textarea')) { e.preventDefault(); return sendPin(e.target.closest('.pane').dataset.pane); } if (e.key === 'Enter' && !e.shiftKey && e.target.matches('#ask textarea, .askstep textarea, #th footer textarea') && !e.isComposing) { e.preventDefault(); if (e.target.closest('#th')) return sendTh('', true); e.target.closest('.askstep') ? e.target.nextElementSibling.click() : submit(); } });
let timer = 0, updated = false;
async function refresh(now = false) { // now: even while something is selected or written, because draw() puts the cursor back
  clearTimeout(timer);
  try {
    const r = await fetch('/api/state?v=' + version, { headers: D ? { 'x-ade-token': D.token } : {} });
    if (r.status === 200) {
      const next = await r.json(), first = !D, sel = getSelection();
      const typing = floating || $('#ask textarea').value || Object.values(drafts).some(Boolean) || document.activeElement?.closest('#term');
      if (D && D.build !== next.build) { if (!typing) return location.reload(); updated = true; ({ token: D.token } = next); } // the app was updated, and old page code may not fit what it sends. What is half written can still be sent
      if (first || D.build === next.build && ((now || (!sel || sel.isCollapsed) && !document.activeElement?.dataset.draft) && !drag)) {
        if (D && D.topics[0]?.id + D.topics.length + D.decisions.length !== next.topics[0]?.id + next.topics.length + next.decisions.length) past = null;
        const lost = D && Object.entries(next.inbox.going).find(([id, g]) => g.error && !D.inbox.going[id]?.error);
        D = next; version = D.version; if (lost) toast(`Your answer to ${D.chats.find(c => 'chat:' + c.id === lost[0])?.name || 'a chat'} was not sent. ${lost[1].error}`); if (first && !location.hash) { V.item = 'chief:'; history.replaceState(null, '', urlOf(V)); }
        draw(); showAsking();
      }
    } else if (r.status !== 304) throw new Error(await r.text());
    $('#gone')?.remove();
  } catch (e) { if (!$('#gone')) $('#page').insertAdjacentHTML('afterbegin', '<p class="warn" id="gone">The app is not answering, so this page may be out of date.</p>'); }
  if (V.sec === 'agents' && !document.hidden) await readCrew(); if (V.sec === 'system' && !document.hidden && one()) running(scope()[0]); if (V.sec === 'today' && !document.hidden && one()) readPlan(one().id);
  if (V.item.startsWith('map:') && !document.hidden) { const m = mapAt(V.item.slice(4)); readMap(m.p, m.days); }
  drawFloat(); timer = setTimeout(() => refresh(), V.sec === 'agents' ? 4000 : D?.launch.runs.some(r => GOING.includes(r.state)) ? 2500 : Object.values(D?.inbox.going || {}).some(g => g.state === 'soon' || g.state === 'sending') || D?.chief.messages.some(m => m.busy) || D?.guides.some(g => g.steps.some(s => s.asks.some(q => q.busy))) ? 1200 : 10_000);
}
readUrl(); refresh();
