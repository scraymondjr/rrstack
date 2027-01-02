// The page of one piece of agent work, and of an open chat: what needs you, four cards, its stages, a timeline, and what it worked from.
// The head is drawn with the rest of the page. The parts under it come from /api/work, asked for only while the item is on screen, and change in place.
const NEED = { review: 'Look at the pull request', ready: 'Look at what it made', asks: 'Answer it', blocked: 'Answer its question', failed: 'Start it again or drop it', late: 'See what happened', proposed: 'Say if it may start' };
const long = ms => ms < 60_000 ? 'under a minute' : ms < 36e5 ? `${Math.round(ms / 6e4)} min` : ms < 864e5 ? `${Math.floor(ms / 36e5)} h ${Math.round(ms % 36e5 / 6e4)} min`.replace(' 0 min', '') : `${Math.round(ms / 864e5)} days`;

/** `kit` holds the page's own pieces. D, item and token are functions, because they change. */
export function makeWork(kit) {
  const { D, item, esc, many, when, low, pn, short, inline, open, edit, askCard, ask1, keys, later, draw, RUN, NEEDS } = kit, $ = q => document.querySelector(q);
  const got = {}, chosen = {}, shown = new Set(), cut = s => s.length > 110 ? s.slice(0, 109).trimEnd() + '…' : s, link = (to, html) => `<button class="a" data-item="${esc(to)}">${html}</button>`;
  const runOf = it => it.startsWith('run:') && D().drive.runs.find(r => r.id === it.slice(4)), chatOf = it => it.startsWith('chat:') && D().chats.find(c => c.id === it.slice(5));
  const chatIn = r => r.copy && D().chats.find(c => c.dir === r.copy || c.dir.startsWith(r.copy + '/')); // the agent's own chat, while it is open
  const needs = (r, c) => r ? NEEDS.includes(r.state) ? (q => r.state === 'asks' && q?.question ? cut(ask1(q)) : NEED[r.state])(chatIn(r)) : '' : c.question && !later(c) ? cut(ask1(c)) : '';
  const card = (name, big, sub = '', tone = '') => `<div class="wcard ${tone}"><small>${name}</small><b>${big}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;

  const PART = {
    cards(r, c, x) {
      const need = needs(r, c), on = r ? ['starting', 'working'].includes(r.state) : c.state === 'Working', m = x?.made, files = m?.files ? `${many(m.files, 'file')} changed${m.fresh ? `, ${m.fresh} new` : ''}` : '';
      const made = !x ? ['...'] : m.pr ? [m.pr.open ? link(`pr:${(r || c).p}|${m.pr.n}`, `Pull request ${m.pr.n}`) : `Pull request ${m.pr.n}`, files || (m.pr.files ? `${many(m.pr.files, 'file')} changed` : '')] : files ? [files, esc(m.names)] : !m.known ? [r?.state === 'proposed' ? 'Nothing yet' : 'Not known'] : ['No files changed', c?.said ? '<button class="a" data-wtalk>Read its answer</button>' : ''];
      return card('Needs you', esc(need || 'Nothing'), '', need ? 'w' : 'ok') + card('Right now', on ? esc(x?.now || 'Working') : r ? esc(RUN[r.state]) : c.state === 'Asks you' ? 'Waiting for you' : 'Finished, not working', '', on ? 'on' : '') + card('Made so far', ...made) + card('Choices it made', x ? x.choices : '...', !x ? '' : x.choices ? 'Marked in the timeline' : 'It has not noted any choices');
    },
    track: (r, c, x) => x?.stages ? `<ol class="wtrack" aria-label="Stages">${x.stages.map((s, i) => `<li class="${s.state}" ${s.state === 'now' ? 'aria-current="step"' : ''}><b>${s.name}</b><small>${s.state === 'next' ? '' : s.ms && i < 4 ? long(s.ms) + (s.state === 'now' ? i === 3 ? ' so far' : ', now' : '') : s.state === 'now' ? i === 4 ? 'Done' : 'Now' : x.steps && i === 2 ? 'None seen' : ''}</small></li>`).join('')}</ol>` : '',
    line(r, c, x, it) {
      if (!x) return `<p class="m">${got[it]?.lost ? 'Its steps could not be read. Trying again.' : 'Reading its steps...'}</p>`;
      const step = e => `<li class="${e.kind} ${e.bad ? 'bad' : ''}"><time>${when(e.at)}</time><div><b>${esc(e.title)}</b>${e.sub ? `<span>${esc(e.sub)}</span>` : ''}${e.quiet ? `<small>${esc(e.quiet)}</small>` : ''}</div></li>`;
      const pick = y => { const sel = chosen[it] === y.id, t = y.on.length ? 'button' : 'div', names = x.sources.flatMap(g => g.L).filter(s => y.on.includes(s.id)).map(s => s.name); return `<li class="choice"><time>${when(y.at)}</time><${t} class="wpick" ${y.on.length ? `data-wpick="${esc(y.id)}" aria-pressed="${sel}"` : ''}><em>Its choice</em><b>${esc(y.what)}</b>${y.why ? `<span><i>Why:</i> ${esc(y.why)}</span>` : ''}${y.instead ? `<span><i>Turned down:</i> ${esc(y.instead)}</span>` : ''}${y.last ? '<small>From its last summary, without a separate reason</small>' : ''}${names.length ? `<small>${sel ? `Based on: ${esc(names.join(', '))}` : `Based on ${many(names.length, 'thing')}. Press to mark ${names.length === 1 ? 'it' : 'them'}`}</small>` : ''}</${t}></li>`; };
      const state = x.on ? x.now : r ? RUN[r.state] : c.state === 'Asks you' ? 'Waiting for your answer' : 'Finished, not working';
      return `${x.why ? `<p class="m">${esc(x.why)}</p>` : ''}<ol class="wline">${x.entries.map(e => e.choice ? pick(e.choice) : step(e)).join('')}<li class="now ${x.on ? 'live' : ''}"><time>now</time><div><b>${esc(state)}</b></div></li></ol>`;
    },
    from(r, c, x, it) {
      if (!x) return ''; const on = x.entries.find(e => e.choice && e.choice.id === chosen[it])?.choice.on || [];
      const row = s => { const body = `<b>${esc(s.name)}</b>${s.sub ? `<small>${esc(s.sub)}</small>` : ''}`, cls = `wsrc ${on.includes(s.id) ? 'lit' : on.length ? 'dim' : ''}`; return s.item ? `<button class="${cls}" data-item="${esc(s.item)}">${body}</button>` : /^https:\/\//.test(s.url || '') ? `<a class="${cls}" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${body}</a>` : `<div class="${cls}">${body}</div>`; };
      return x.sources.map(g => `<h3>${esc(g.name)}</h3>${g.L.map(row).join('')}${g.more ? `<p class="m">and ${g.more} more</p>` : ''}`).join('');
    },
  };
  const parts = it => { const r = runOf(it), c = chatOf(it); return r || c ? Object.fromEntries(Object.entries(PART).map(([k, f]) => [k, f(r, c, got[it]?.now, it)])) : null; };
  const page = (it, top, head) => { read(it); const P = parts(it), at = k => `<div data-part="${k}" class="w${k}">${P[k]}</div>`; return `<div class="work">${top}${head}${at('cards')}${at('track')}<div class="wtwo"><section><h2>Timeline</h2>${at('line')}</section><section><h2>What it is working from</h2>${at('from')}</section></div></div>`; };
  /** What has focus and how far a screen was scrolled, to put back after a redraw. */
  function hold() {
    const e = document.activeElement?.closest('.work button, .work a'), same = e && ['item', 'wpick', 'wterm', 'wtalk', 'run', 'answer', 'key'].filter(k => k in e.dataset).map(k => `[data-${k}="${CSS.escape(e.dataset[k])}"]`).join(''), at = $('.work .screen')?.scrollTop;
    return () => { if (same && !document.activeElement?.closest('.work')) $('.work ' + same)?.focus({ preventScroll: true }); if (at && $('.work .screen')) $('.work .screen').scrollTop = at; };
  }
  /** Changes only the parts that differ, and keeps what is being read where it is. */
  function paint() {
    const P = parts(item()); if (!P || !$('.work')) return; const box = $('#side'), back = hold(), mark = [...box.querySelectorAll('.work h2')].filter(h => h.getBoundingClientRect().top < innerHeight / 2).at(-1), was = mark?.getBoundingClientRect().top;
    for (const e of document.querySelectorAll('.work [data-part]')) { const t = document.createElement('template'); t.innerHTML = P[e.dataset.part]; if (t.innerHTML !== e.innerHTML) e.replaceChildren(t.content); }
    if (mark) box.scrollTop += mark.getBoundingClientRect().top - was; back();
  }
  async function read(it) {
    const x = got[it] ||= {}; if (x.busy || x.at > Date.now() - 4000) return; x.busy = true;
    const t = await fetch('/api/work?item=' + encodeURIComponent(it), { headers: { 'x-ade-token': kit.token() } }).then(r => r.ok ? r.text() : null).catch(() => null), lost = t === null; x.busy = false; x.at = Date.now();
    if (!lost && t !== x.text) { x.text = t; x.now = JSON.parse(t); x.due = true; } else if (lost !== !!x.lost) x.due = true; x.lost = lost; if (it !== item()) return;
    if (x.due && getSelection().isCollapsed) { x.due = false; paint(); }
  }
  setInterval(() => { if (!document.hidden && D() && /^(run|chat):/.test(item()) && $('.work')) read(item()); }, 5000);
  document.addEventListener('click', e => {
    const d = e.target.closest('button')?.dataset, it = item(); if (!d) return;
    if ('wpick' in d) { chosen[it] = chosen[it] === d.wpick ? '' : d.wpick; paint(); }
    for (const k of ['wterm', 'wtalk']) if (k in d) { if (!shown.delete(k + it)) shown.add(k + it); draw(); if (k === 'wtalk' && shown.has(k + it)) $('.work')?.nextElementSibling?.scrollIntoView(); }
  });
  return {
    hold, talking: it => shown.has('wtalk' + it),
    run(r) {
      const it = 'run:' + r.id, b = (k, t, main) => `<button class="btn ${main ? 'main' : ''}" data-run="${k}" data-id="${r.id}">${t}</button>`, need = NEEDS.includes(r.state), q = r.state === 'asks' && chatIn(r)?.question, live = r.terminal && !['merged', 'closed'].includes(r.state), stuck = live && r.state === 'blocked', s = D().drive.sessions.find(x => x.id === r.sid), by = r.by === 'You' ? 'you' : r.by === 'The lead' ? 'the lead' : r.by === 'Keep going' ? 'Keep going' : r.by[0].toLowerCase() + r.by.slice(1);
      const go = `${r.state === 'proposed' ? b('approve', 'Start it', 1) : ''}${r.state === 'ready' && r.repo ? b('publish', 'Open a pull request', 1) : ''}${r.state === 'failed' ? b('again', r.unsynced ? 'Start from the GitHub copy anyway' : 'Try again', 1) : ''}${r.state === 'review' ? `<button class="btn main" ${open('pr', r.p + '|' + r.pr)}>See the pull request</button>` : ''}`, screen = cls => `<pre class="screen ${cls}" data-screen="${r.id}">Reading...</pre>${keys(r.id)}`;
      // A question about permission is only on its screen, so its last lines are shown with the keys that answer it
      const top = !need ? '' : q ? `<section class="wask">${askCard(q.split('\n'))}</section>` : `<section class="wask"><div class="ask"><p class="q">${esc(needs(r))}</p>${r.note ? `<p class="said">${inline(r.note)}</p>` : ''}${stuck ? screen('end') : ''}${go ? `<p>${go}</p>` : ''}</div></section>`;
      return page(it, top, `<h1>${esc(r.title)}</h1><p class="m">${esc(pn(r.p))}${s ? ', ' + esc(s.name) : ''}. ${esc(r.who)}, ${r.state === 'proposed' ? 'asked for' : 'started'} ${low(when(r.at))} by ${esc(by)}</p><p class="wgo">${live && !stuck ? `<button class="btn" data-wterm aria-pressed="${shown.has('wterm' + it)}">${shown.has('wterm' + it) ? 'Hide its terminal' : 'Show its terminal'}</button>` : ''}${r.url ? `<a class="btn" href="${esc(/^https:/.test(r.url) ? r.url : '#')}" target="_blank" rel="noreferrer">${r.pr ? 'See it on GitHub' : 'Watch or talk to the agent'}</a>` : ''}${['merged', 'closed', 'review'].includes(r.state) ? '' : b('drop', r.state === 'working' ? 'Stop it' : 'Drop it')}</p>${live && !stuck && shown.has('wterm' + it) ? screen('') : ''}`);
    },
    chat(c) {
      const it = 'chat:' + c.id, top = c.question ? `<section class="wask">${askCard(c.question.split('\n'))}<p>${later(c) ? `<button class="btn" ${edit('bring_back', { item: c.id })}>Saved for later. Bring it back</button>` : `<button class="btn" ${edit('save_for_later', { item: c.id })}>Answer later</button>`}</p></section>` : '';
      return page(it, top, `<h1>${esc(c.name)}</h1><p class="m">${c.p ? esc(pn(c.p)) + '. ' : ''}Open chat${c.since ? `, started ${low(when(c.since))}` : ''}</p><p class="wgo"><button class="btn" data-termchat="${esc(c.id)}" data-name="${esc(c.name)}">Show its terminal</button><button class="btn" data-wtalk aria-pressed="${shown.has('wtalk' + it)}">${shown.has('wtalk' + it) ? 'Hide the conversation' : 'Show the conversation'}</button></p>`);
    },
  };
}
