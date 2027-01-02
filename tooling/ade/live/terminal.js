// The terminal panel at the bottom. It is drawn once and left alone when the rest of the page redraws.
import { Terminal } from './vendor/xterm.mjs';

export function makePanel({ post, token, nonce, onChange }) {
  const box = document.querySelector('#term'), LOOK = { background: '#131a23', foreground: '#dfe6ee', cursor: '#8fb1ff', selectionBackground: '#35507f' };
  let now = null, list = [], tall = false;
  const make = document.createElement.bind(document); // the terminal adds its own style sheets, which this page only allows with its key
  document.createElement = (tag, o) => { const e = make(tag, o); if (String(tag).toLowerCase() === 'style') e.nonce = nonce(); return e; };
  box.innerHTML = '<header><div class="tabs2" role="tablist" aria-label="Terminals"></div><button data-termnew>New terminal</button><span></span><button data-termtall>Taller</button><button data-termhide>Hide</button></header><div class="tbox"></div>';
  const tabs = box.querySelector('.tabs2'), room = box.querySelector('.tbox');
  function fit(term) {
    const cell = term._core._renderService.dimensions.css.cell; if (!cell.width) return;
    const cols = Math.max(20, Math.floor((room.clientWidth - 30) / cell.width)), rows = Math.max(5, Math.floor((room.clientHeight - 16) / cell.height));
    if (cols !== term.cols || rows !== term.rows) term.resize(cols, rows);
  }
  function stop() { now?.quit.abort(); now?.term.dispose(); room.replaceChildren(); now = null; }
  async function show(t, quiet) {
    box.hidden = false; if (now?.t === t) { if (!quiet) now.term.focus(); return; }
    stop(); const term = new Terminal({ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, lineHeight: 1.2, theme: LOOK, scrollback: 5000, cursorBlink: true, macOptionIsMeta: true }), quit = new AbortController(), me = now = { t, term, quit };
    term.open(room); fit(term); if (!quiet) term.focus(); draw(); onChange();
    let id = '', queue = [], sending = false;
    const flush = async () => { if (sending || !id) return; sending = true; while (queue.length) { const all = queue.join(''); queue = []; await post('/api/term/type', { id, d: btoa(String.fromCharCode(...new TextEncoder().encode(all))) }).catch(() => {}); } sending = false; };
    term.onData(d => { for (let n = 0; n < d.length; n += 8000) queue.push(d.slice(n, n + 8000)); flush(); });
    term.onResize(({ rows, cols }) => id && post('/api/term/size', { id, rows, cols }).catch(() => {}));
    try {
      const r = await fetch(`/term?t=${t}&rows=${term.rows}&cols=${term.cols}`, { headers: { 'x-ade-token': token() }, signal: quit.signal }); if (!r.ok) throw new Error(await r.text());
      id = r.headers.get('x-view'); flush();
      for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; term.write(value); }
      if (now === me) term.write('\r\n\x1b[2mThis terminal has ended, or its view was closed.\x1b[0m\r\n');
    } catch (e) { if (now === me && e.name !== 'AbortError') term.write(`\r\n${e.message}\r\n`); }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  function draw() {
    const L = now && !list.some(x => x.t === now.t) ? [...list, { t: now.t, name: now.name || 'Agent', guest: true }] : list;
    tabs.innerHTML = L.map(x => `<span class="${now?.t === x.t ? 'at' : ''}"><button role="tab" aria-selected="${now?.t === x.t}" data-termtab="${esc(x.t)}">${esc(x.name)}</button><button data-termclose="${esc(x.t)}" ${x.guest ? 'data-guest="1"' : ''} aria-label="Close ${esc(x.name)}">×</button></span>`).join('');
  }
  new ResizeObserver(() => now && fit(now.term)).observe(room);
  return {
    show: (t, name, quiet) => { const p = show(t, quiet); if (now) now.name = name; draw(); return p; },
    list(L) { list = L; draw(); },
    hide() { box.hidden = true; stop(); draw(); onChange(); },
    tall() { tall = !tall; box.classList.toggle('tall', tall); box.querySelector('[data-termtall]').textContent = tall ? 'Shorter' : 'Taller'; },
    get at() { return now?.t || ''; }, get open() { return !box.hidden; },
  };
}
