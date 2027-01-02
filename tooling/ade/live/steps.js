// What an agent is doing, as cards, a track and a timeline, so that nobody has to read its terminal. The same for agent work and for open chats.
// Everything an agent wrote goes through esc(). It is shown as the agent's, never as the owner's.
const STAGES = ['Understand', 'Write', 'Check', 'Pull request', 'Merged'], GROUP = { you: 'Your decisions and words', decisions: 'Other decisions on record', told: 'Messages it was sent', rules: 'The rules it follows', docs: 'Documents', web: 'Web pages', chats: 'Chats', code: 'Code', other: 'Also named by the agent' };
const spell = ms => { const m = Math.round(ms / 60_000); return m < 1 ? 'under 1 min' : m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} days`; };
const KEYS = ['basis', 'terminal', 'item', 'answer', 'key', 'run', 'termchat', 'edittool'];

/** `page` gives what belongs to one item, read fresh each time it is drawn. */
export function makeView({ esc, open, many, when, token, page, after }) {
  const got = {}, shown = new Set(); let chosen = '', busy = ''; // what was read for each item, whose terminal is open, and the choice that is marked
  const box = () => document.querySelector('[data-steps]');
  async function read(item) {
    if (busy === item) return; busy = item;
    try { const r = await fetch('/api/timeline?item=' + encodeURIComponent(item), { headers: { 'x-ade-token': token() } }), t = r.ok ? await r.text() : ''; if (!t && r.status !== 404 || got[item]?.text === t && t) return; for (const k of Object.keys(got).slice(0, -8)) delete got[k]; got[item] = { text: t, x: t ? JSON.parse(t) : null }; paint(item); } catch { /* the next look tries again */ } finally { if (busy === item) busy = ''; }
  }
  /** Draws only this part again. What is selected, in focus or scrolled to stays as it was. */
  function paint(item) { const b = box(); if (!b || b.dataset.steps !== item || !getSelection().isCollapsed) return; const f = held(); b.innerHTML = inner(item); hold(f); after(); }
  const held = () => { const e = document.activeElement, k = e?.closest?.('[data-steps]') && (e.hasAttribute('href') ? 'href' : KEYS.map(k => 'data-' + k).find(k => e.hasAttribute(k))); return k ? `[data-steps] [${k}="${CSS.escape(e.getAttribute(k))}"]` : ''; }, hold = f => { if (f) document.querySelector(f)?.focus({ preventScroll: true }); };
  const card = (name, big, sub = '', tone = '') => `<div class="sc ${tone}"><h3>${name}</h3><b>${big}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const track = x => { const at = STAGES.indexOf(x.stage); return `<ol class="track" aria-label="Stages">${STAGES.map((s, i) => { const ms = s === 'Pull request' && x.prAt && !x.merged ? Date.now() - x.prAt : x.spent[s] || 0; return `<li class="${i < at || x.merged ? 'done' : i === at ? 'at' : ''}" ${i === at ? 'aria-current="step"' : ''}><b>${s}</b><small>${ms ? spell(ms) : i === at && !x.merged ? 'now' : ''}</small></li>`; }).join('')}</ol>`; };
  function timeline(x, now, tone) {
    const E = [...x.steps.map(s => ({ at: s.from, html: `<li class="${s.bad ? 'bad' : ''}"><time>${when(s.from)}</time><div><b>${esc(s.title)}</b>${s.sub ? `<small>${esc(s.sub)}</small>` : ''}${s.quiet ? `<small class="quiet">${esc(s.quiet)}</small>` : ''}</div></li>` })),
      ...x.choices.map(c => ({ at: c.at, html: `<li class="pick"><time>${when(c.at)}</time><button data-basis="${esc(c.id)}" aria-pressed="${chosen === c.id}"><em>It chose</em><b>${esc(c.what)}</b><span>Why: ${esc(c.why)}</span>${c.instead ? `<span class="m">Instead of: ${esc(c.instead)}</span>` : ''}${c.on.length ? `<small>${chosen === c.id ? `Marked: the ${many(c.on.length, 'thing')} it is based on` : `Based on ${many(c.on.length, 'thing')}. Press to mark ${c.on.length === 1 ? 'it' : 'them'}`}</small>` : ''}</button></li>` }))].sort((a, b) => a.at - b.at);
    const ends = x.ends.length ? `<div class="ends"><h3>What it decided, from its closing note</h3><ul>${x.ends.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : x.choices.length ? '' : '<p class="m">It has not noted any choices.</p>';
    return `<h2>Timeline</h2>${x.record === 'yes' ? '' : `<p class="m">${x.record === 'none' ? 'The steps of this agent are not available. Only Claude Code on this computer keeps a record the ADE can read.' : 'Its steps are not available. No record of its chat was found yet.'}</p>`}<ol class="tl">${E.map(e => e.html).join('')}<li class="now ${tone}"><time>now</time><div><b>${now}</b></div></li></ol>${ends}`;
  }
  const source = (x, on) => { const name = esc(x.t), t = x.item ? `<button class="a" ${open(...x.item.split(/:(.*)/s))}>${name}</button>` : x.url ? `<a href="${esc(/^https?:\/\//.test(x.url) ? x.url : '#')}" target="_blank" rel="noopener noreferrer">${name}</a>` : `<span>${name}</span>`; return `<li class="${on.has(x.k) ? 'on' : ''}">${t}${x.sub || x.at || x.said ? `<small>${[x.sub && esc(x.sub), x.at && when(x.at), x.said && 'named by the agent, not seen being read'].filter(Boolean).join(', ')}</small>` : ''}</li>`; };
  function from(x, task) {
    const c = x.choices.find(y => y.id === chosen), on = new Set(c?.on), words = task || x.task;
    return `<h2>What it is working from</h2>${words ? `<section><h3>The task</h3><p>${esc(words.length > 300 ? words.slice(0, 299) + '…' : words)}</p></section>` : ''}${x.groups.map(g => `<section><h3>${GROUP[g.g]}</h3><ul>${g.L.map(y => source(y, on)).join('')}</ul>${g.n > g.L.length ? `<p class="m">and ${g.n - g.L.length} more</p>` : ''}</section>`).join('')}`;
  }
  function inner(item) {
    const g = page(item); if (!g) return ''; const x = got[item]?.x, n = x?.choices.length || x?.ends.length || 0, f = x?.files, now = g.now || (x?.now ? esc(x.now) : 'Working');
    return `${g.ask}<h1>${g.title}</h1><p class="m">${g.sub}</p><p class="sbtns">${g.buttons}${g.terminal ? `<button class="btn" data-terminal="${esc(item)}" aria-pressed="${shown.has(item)}">${shown.has(item) ? 'Hide' : 'Show'} its terminal</button>` : ''}</p>${g.terminal && shown.has(item) ? g.terminal : ''}
<div class="scs">${card('Needs you', g.needs || 'Nothing', g.needsSub, g.needs ? 'w' : 'ok')}${card('Right now', now, '', g.now ? '' : 'on')}${card('Made so far', g.made || (x?.pr ? `Pull request ${x.pr}` : f?.n ? many(f.n, 'file') + ' changed' : x ? f ? 'Nothing yet' : 'Not known' : '...'), f?.n ? `${g.made || x.pr ? many(f.n, 'file') + ' changed' : ''}${f.made ? `${g.made || x.pr ? ', ' : ''}${f.made} new` : ''}` : '')}${card('Choices it made', x ? n || 'None noted' : '...', x?.ends.length ? 'From its closing note' : '')}</div>
${!x ? got[item] ? '<p class="m">What it did could not be read.</p>' : '<p class="m">Reading what it did...</p>' : `${x.track ? track(x) : ''}<div class="tlw"><div>${timeline(x, now, g.now ? '' : 'on')}</div><aside>${from(x, g.task)}</aside></div>`}`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-steps] button'); if (!b) return; const item = b.closest('[data-steps]').dataset.steps;
    if ('basis' in b.dataset) chosen = chosen === b.dataset.basis ? '' : b.dataset.basis; else if ('terminal' in b.dataset) shown.has(item) ? shown.delete(item) : shown.add(item); else return; paint(item);
  });
  return { read, held, hold, html(item) { read(item); return `<div data-steps="${esc(item)}">${inner(item)}</div>`; } };
}
