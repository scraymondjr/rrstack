// Small markdown-to-HTML renderer. Everything is escaped first; raw HTML in a file is shown as text.
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function link(label, href, base) {
  if (/^https?:\/\//i.test(href)) return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  if (/^#/.test(href) || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('/') || href.includes('\\')) return label;
  const parts = base ? base.split('/').slice(0, -1) : [];
  for (const p of href.split('#')[0].split('/')) { if (p === '..') { if (!parts.length) return label; parts.pop(); } else if (p && p !== '.') parts.push(p); }
  const name = parts.join('/');
  if (!/^(checklist\.json$|(docs|notes|plan|product-model)\/.+\.(md|ya?ml|json|txt)$)/.test(name)) return label;
  return `<button type="button" class="filelink" data-file="${esc(name)}">${label}</button>`;
}

export function inline(src, base) {
  const held = [];
  const hold = html => `\u0000${held.push(html) - 1}\u0000`;
  let s = src.replace(/\u0000/g, '');
  s = s.replace(/(`+)([^\n]*?[^`])\1(?!`)/g, (_, __, code) => hold(`<code>${esc(code.trim())}</code>`));
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, (_, c) => hold(esc(c)));
  s = s.replace(/<(https?:\/\/[^\s<>]+)>/g, (_, u) => hold(link(esc(u), u, base)));
  s = s.replace(/<br\s*\/?>/gi, () => hold('<br>'));
  s = esc(s);
  const unesc = u => u.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  s = s.replace(/!?\[([^\]\n]*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+&quot;[^\n]*?&quot;)?\)/g, (_, l, u) => {
    // Pull the tag out of the text so later bold/italic rules can't reach inside an address.
    const html = link('\u0001', unesc(u).replace(/\u0000\d+\u0000/g, ''), base); const [a, b = ''] = html.split('\u0001');
    return hold(a) + l + hold(b);
  });
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, '$1<em>$2</em>')
    .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(?=\S)([^~\n]*?\S)~~/g, '<del>$1</del>');
  for (let i = 0; i < 3 && s.includes('\u0000'); i++) s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => held[n] ?? '');
  return s;
}

const cells = row => {
  const out = ['']; let code = false; const t = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '|') { out[out.length - 1] += '|'; i++; continue; }
    if (t[i] === '`') code = !code;
    if (t[i] === '|' && !code) out.push(''); else out[out.length - 1] += t[i];
  }
  return out.map(c => c.trim());
};
const isRule = l => l !== undefined && l.includes('-') && l.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l);
const item = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const starts = l => /^\s*(#{1,6}\s|```|~~~|>)/.test(l) || item.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);

export function render(md, base = '', depth = 0) {
  const lines = String(md).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  if (depth > 12) return `<p>${esc(md)}</p>`;
  const out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i]; let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^\s*(```+|~~~+)\s*(\S*)/))) {
      const body = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(m[1])) body.push(lines[i++]);
      i++;
      out.push(m[2] === 'mermaid'
        ? `<details class="diagram"><summary>Diagram, as text</summary><pre>${esc(body.join('\n'))}</pre></details>`
        : `<pre><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if ((m = l.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/))) { const n = m[1].length; out.push(`<h${n} data-heading="${esc(m[2])}">${inline(m[2], base)}</h${n}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(l)) {
      const body = [];
      while (i < lines.length && lines[i].trim() && (/^\s*>/.test(lines[i]) || !starts(lines[i]))) body.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${render(body.join('\n'), base, depth + 1)}</blockquote>`); continue;
    }
    if (l.includes('|') && isRule(lines[i + 1])) {
      const head = cells(l); i += 2; const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(cells(lines[i++]));
      out.push(`<div class="table"><table>${head.some(Boolean) ? `<thead><tr>${head.map(c => `<th>${inline(c, base)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map(r => `<tr>${head.map((_, k) => `<td>${inline(r[k] ?? '', base)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if ((m = l.match(item))) {
      const indent = m[1].length, ordered = /\d/.test(m[2]), items = [];
      while (i < lines.length) {
        const k = lines[i].match(item);
        if (!k || k[1].length < indent || k[1].length > indent + 1 || /\d/.test(k[2]) !== ordered) break;
        const body = [k[3]]; i++;
        while (i < lines.length) {
          if (!lines[i].trim()) { if (lines[i + 1]?.trim() && lines[i + 1].match(/^\s*/)[0].length > indent + 1) { body.push(''); i++; continue; } break; }
          const ind = lines[i].match(/^\s*/)[0].length;
          if (ind <= indent + 1 && starts(lines[i])) break;
          body.push(ind > indent ? lines[i].slice(Math.min(ind, indent + 2)) : lines[i]); i++;
        }
        let html = render(body.join('\n'), base, depth + 1).replace(/^<p>([\s\S]*?)<\/p>/, '$1');
        html = html.replace(/^\[( |x|X)\]\s/, (_, c) => `<span class="tick">${c === ' ' ? '☐' : '☑'}</span> `);
        items.push(`<li>${html}</li>`);
        let j = i; while (j < lines.length && !lines[j].trim()) j++;
        if (j > i && lines[j]?.match(item)?.[1].length === indent) i = j;
      }
      const from = ordered ? parseInt(m[2], 10) : 1;
      out.push(ordered ? `<ol${from !== 1 ? ` start="${from}"` : ''}>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      continue;
    }
    const para = [l.trim()]; i++;
    while (i < lines.length && lines[i].trim() && !starts(lines[i]) && !(lines[i].includes('|') && isRule(lines[i + 1]))) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join('\n'), base)}</p>`);
  }
  return out.join('\n');
}
