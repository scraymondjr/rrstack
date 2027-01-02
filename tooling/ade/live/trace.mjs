// What happened behind one answer: what the assistant was given, what it looked up or changed, how long it took and how much it read.
// Kept on this computer only, in one file per answer, newest 300.
import fs from 'node:fs';
import path from 'node:path';

const cut = (s, n) => { const t = typeof s === 'string' ? s : JSON.stringify(s) ?? ''; return t.length > n ? t.slice(0, n) + '…' : t; }, ID = /^[0-9a-f-]{8,40}$/;
/** Build it from the events Claude prints. */
export function watch({ who, rules, given }) {
  const t = { who, at: Date.now(), model: '', ms: 0, turns: 0, read: 0, wrote: 0, could: [], steps: [], rules, given: cut(given, 60_000), failed: 'It ended without an answer. It ran out of time, was stopped, or could not start.' }; // until an answer comes
  return { t, event(e) {
    if (e.type === 'system' && e.subtype === 'init') { t.model = e.model || ''; t.could = (e.tools || []).map(x => x.replace(/^mcp__ade__/, '')); }
    else if (e.type === 'assistant') for (const b of e.message?.content || []) { if (b.type === 'tool_use') t.steps.push({ id: b.id, at: Date.now() - t.at, tool: b.name.replace(/^mcp__ade__/, ''), asked: cut(b.input, 1500), got: '' }); }
    else if (e.type === 'user' && Array.isArray(e.message?.content)) for (const b of e.message.content) { const s = b.type === 'tool_result' && t.steps.find(x => x.id === b.tool_use_id); if (s) { s.got = cut(Array.isArray(b.content) ? b.content.map(c => c.text || '').join('\n') : b.content, 4000); s.failed = !!b.is_error; } }
    else if (e.type === 'result') { const u = e.usage || {}; t.ms = e.duration_ms || 0; t.turns = e.num_turns || 0; t.read = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); t.wrote = u.output_tokens || 0; t.failed = e.is_error ? cut(e.result, 400) || 'It ended with an error, and did not say which.' : ''; }
  } };
}
export function makeTraces(cfg) {
  const dir = path.join(cfg.data, 'traces');
  return {
    keep(id, { t }) { t.ms ||= Date.now() - t.at; try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(t), { mode: 0o600 }); const L = fs.readdirSync(dir).map(f => [f, fs.statSync(path.join(dir, f)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [f] of L.slice(300)) fs.rmSync(path.join(dir, f)); return id; } catch (e) { console.error(e.message); return ''; } },
    read(id) { if (!ID.test(id || '')) return null; try { return JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')); } catch { return null; } },
  };
}
