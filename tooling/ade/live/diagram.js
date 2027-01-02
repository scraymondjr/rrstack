// Draws a diagram from its editable source, in the page: the app's own font, real text, boxes you can open.
export const Diagram = (() => {
  const NS = 'http://www.w3.org/2000/svg', cache = new Map(), spot = new Map(); // spot: where the person left each diagram
  const el = (n, a, kids = []) => { const e = document.createElementNS(NS, n); for (const k in a) if (a[k] !== undefined) e.setAttribute(k, a[k]); e.append(...kids); return e; };
  const paint = c => !c || c === 'transparent' ? 'none' : c;
  const line = P => P.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
  const curve = P => P.length < 3 ? line(P) : P.slice(1).reduce((d, p, i) => { const a = P[i - 1] || P[i], b = P[i], n = P[i + 2] || p; return `${d}C${b[0] + (p[0] - a[0]) / 6} ${b[1] + (p[1] - a[1]) / 6} ${p[0] - (n[0] - b[0]) / 6} ${p[1] - (n[1] - b[1]) / 6} ${p[0]} ${p[1]}`; }, `M${P[0][0]} ${P[0][1]}`);
  const head = (a, b) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), p = r => [b[0] - 11 * Math.cos(t + r), b[1] - 11 * Math.sin(t + r)]; return line([p(.45), b, p(-.45)]); };

  /** The words in a box: its own label, or any text lying inside it. */
  const inBox = (b, E) => E.filter(t => t.type === 'text' && (t.containerId === b.id || t.x + t.width / 2 > b.x && t.x + t.width / 2 < b.x + b.width && t.y + t.height / 2 > b.y && t.y + t.height / 2 < b.y + b.height)).sort((a, c) => a.y - c.y || a.x - c.x).map(t => t.text.replace(/\s+/g, ' ').trim());
  // A frame around other boxes is a background. Only boxes that hold nothing but words can be opened.
  const opens = (b, E) => ['rectangle', 'ellipse', 'diamond'].includes(b.type) && inBox(b, E).length > 0 && !E.some(o => o !== b && ['rectangle', 'ellipse', 'diamond'].includes(o.type) && o.x >= b.x && o.y >= b.y && o.x + o.width <= b.x + b.width && o.y + o.height <= b.y + b.height && o.width * o.height < b.width * b.height);

  function shape(e, E, picked) {
    const { x, y, width: w, height: h } = e, s = { stroke: paint(e.strokeColor), 'stroke-width': Math.min(e.strokeWidth || 1, 2), fill: paint(e.backgroundColor), 'stroke-dasharray': { dashed: '7 5', dotted: '2 4' }[e.strokeStyle], opacity: (e.opacity ?? 100) / 100, transform: e.angle ? `rotate(${e.angle * 180 / Math.PI} ${x + w / 2} ${y + h / 2})` : undefined };
    if (e.type === 'text') {
      const L = e.text.split('\n'), step = (e.fontSize || 16) * (e.lineHeight || 1.25), at = { center: ['middle', x + w / 2], right: ['end', x + w] }[e.textAlign] || ['start', x];
      return el('text', { 'font-size': e.fontSize, fill: e.strokeColor, 'text-anchor': at[0], opacity: s.opacity, transform: s.transform, 'font-weight': e.fontSize >= 18 ? 600 : undefined }, L.map((t, i) => { const k = el('tspan', { x: at[1], y: y + step * i + step * .5 + e.fontSize * .35 }); k.textContent = t; return k; }));
    }
    if (e.type === 'arrow' || e.type === 'line') {
      const P = (e.points || []).map(p => [x + p[0], y + p[1]]); if (P.length < 2) return;
      const ends = [e.endArrowhead && head(P.at(-2), P.at(-1)), e.startArrowhead && head(P[1], P[0])].filter(Boolean);
      return el('g', { ...s, fill: 'none' }, [el('path', { d: (e.roundness ? curve : line)(P), fill: e.type === 'line' && e.backgroundColor ? s.fill : 'none' }), ...ends.map(d => el('path', { d, 'stroke-dasharray': 'none' }))]);
    }
    const node = e.type === 'ellipse' ? el('ellipse', { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, ...s }) : e.type === 'diamond' ? el('path', { d: `M${x + w / 2} ${y}L${x + w} ${y + h / 2}L${x + w / 2} ${y + h}L${x} ${y + h / 2}Z`, ...s }) : e.type === 'rectangle' ? el('rect', { x, y, width: w, height: h, rx: e.roundness ? 8 : 3, ...s }) : null;
    if (node && opens(e, E)) { node.dataset.box = e.id; node.setAttribute('tabindex', 0); node.setAttribute('role', 'button'); node.setAttribute('aria-label', inBox(e, E).join('. ')); if (e.id === picked) node.classList.add('picked'); if (s.fill === 'none') node.setAttribute('pointer-events', 'all'); }
    return node;
  }

  /** Draws into a stage. Drag to move, pinch or Ctrl and scroll to zoom. Plain scrolling still moves the page. */
  async function show(stage, url, picked, onBox, known = {}) {
    if (!cache.has(url)) { const r = await fetch(url); if (!r.ok) { stage.textContent = 'This diagram could not be read.'; return; } cache.set(url, await r.json()); }
    if (!stage.isConnected) return;
    const E = cache.get(url), X = E.flatMap(e => e.points ? e.points.map(p => e.x + p[0]) : [e.x, e.x + e.width]), Y = E.flatMap(e => e.points ? e.points.map(p => e.y + p[1]) : [e.y, e.y + e.height]);
    if (!E.length) { stage.textContent = 'This diagram is empty.'; return; }
    const B = { x: Math.min(...X) - 16, y: Math.min(...Y) - 16 }; B.w = Math.max(...X) + 16 - B.x; B.h = Math.max(...Y) + 16 - B.y;
    // In the page a diagram is as wide as its panel and as tall as it needs, so a tall one stays readable. The page scrolls
    const W = stage.clientWidth, full = 'full' in stage.dataset, tall = full ? stage.clientHeight : Math.max(B.h * Math.min(1, W / B.w), 260), fit = Math.min(full ? 2 : 1, W / B.w, tall / B.h);
    // Boxes under lines under words, so a frame never covers what is in it
    const svg = el('svg', { width: W, height: tall, role: 'group' }), g = el('g', {}, E.map(e => shape(e, E, picked)).filter(Boolean)), badge = e => el('g', { class: 'why', 'data-box': e.id, transform: `translate(${e.x + e.width - 3} ${e.y + 3})` }, [el('circle', { r: 10, 'data-box': e.id }), el('text', { 'text-anchor': 'middle', y: 4.5, 'font-size': 13 }, ['?']), el('title', {}, ['Why it is this way'])]); g.append(...E.filter(e => Object.hasOwn(known, e.id)).map(badge)); svg.append(g); stage.replaceChildren(svg);
    let v = spot.get(url) || { k: fit, x: (W - B.w * fit) / 2 - B.x * fit, y: (tall - B.h * fit) / 2 - B.y * fit };
    const put = () => { g.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`); };
    const keep = () => { put(); spot.set(url, v); };
    const zoom = (f, x = W / 2, y = tall / 2) => { const k = Math.min(3, Math.max(fit * .8, v.k * f)); v = { k, x: x - (x - v.x) * k / v.k, y: y - (y - v.y) * k / v.k }; keep(); };
    const p = picked && E.find(e => e.id === picked);
    if (p) { const cx = v.x + (p.x + p.width / 2) * v.k, cy = v.y + (p.y + p.height / 2) * v.k; if (cx < 40 || cx > W - 40 || cy < 40 || cy > tall - 40) v = { ...v, x: v.x + W / 2 - cx, y: v.y + tall / 2 - cy }; }
    put();
    let from = null, moved = false;
    svg.onpointerdown = e => { from = [e.clientX - v.x, e.clientY - v.y, e.clientX, e.clientY]; moved = false; };
    svg.onpointermove = e => { if (!from || !e.buttons) return; if (!moved && Math.hypot(e.clientX - from[2], e.clientY - from[3]) < 5) return; if (!moved) svg.setPointerCapture(e.pointerId); moved = true; v = { ...v, x: e.clientX - from[0], y: e.clientY - from[1] }; keep(); };
    svg.onpointerup = svg.onpointercancel = () => { from = null; };
    svg.onclick = e => { const id = e.target.dataset?.box; if (id && !moved) onBox(id); };
    svg.onkeydown = e => { const id = e.target.dataset?.box; if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onBox(id); } };
    svg.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = svg.getBoundingClientRect(); zoom(Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    return { zoom, reset() { spot.delete(url); v = { k: fit, x: (W - B.w * fit) / 2 - B.x * fit, y: (tall - B.h * fit) / 2 - B.y * fit }; put(); } };
  }
  /** Every part that can be opened, with its words. */
  const boxes = E => E.filter(e => opens(e, E)).map(e => ({ id: e.id, words: inBox(e, E) }));
  const words = (url, id) => { const E = cache.get(url), b = E?.find(e => e.id === id); return b ? inBox(b, E) : null; };
  const ready = async url => { if (!cache.has(url)) { const r = await fetch(url); if (r.ok) cache.set(url, await r.json()); } };
  return { show, words, ready, boxes };
})();
