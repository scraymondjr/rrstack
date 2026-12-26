// Conversations. Each is one file in data/threads/, one message per line.
import fs from 'node:fs';
import path from 'node:path';
import { addLine, readLines, newId, isId, stamp } from './store.mjs';
import { readablePath, Refused, CHECKLIST } from './files.mjs';
import { view } from './checklist.mjs';
import * as drafts from './drafts.mjs';
import { promptFor, run, ClaudeFailed } from './claude.mjs';
import { render } from './md.mjs';
import { checkBlocks } from './blocks.mjs';

export function makeThreads(cfg) {
  const dir = path.join(cfg.dataDir, 'threads');
  fs.mkdirSync(dir, { recursive: true });
  const file = id => { if (!isId(id)) throw new Refused('No such conversation.', 404); return path.join(dir, id + '.jsonl'); };
  const ids = () => fs.readdirSync(dir).filter(f => f.endsWith('.jsonl') && isId(f.slice(0, -6))).map(f => f.slice(0, -6)).sort();
  let busy = null; // one question at a time: { threadId, step, since, stop }

  // A question cut off by a restart would otherwise look like it is still being answered.
  for (const id of ids()) if (readLines(file(id)).at(-1)?.from === 'you') addLine(file(id), { id: newId(), ...stamp(), from: 'claude', kind: 'problem', code: 'restart', text: 'The app was restarted before this was answered. Your message is saved, so you can ask again.' });

  function get(id) {
    const msgs = readLines(file(id));
    if (!msgs.length) throw new Refused('No such conversation.', 404);
    return {
      id,
      messages: msgs.map(m => {
        const o = { ...m };
        if (m.from === 'claude' && m.kind !== 'problem') o.html = render(m.text);
        if (m.blocks) o.blocks = checkBlocks(m.blocks).blocks; // checked again, in case the file was edited by hand
        if (m.draft) try { o.draft = drafts.forScreen(drafts.load(cfg, m.draft)); } catch { o.draft = null; }
        return o;
      }),
      working: busy?.threadId === id ? { step: busy.step, seconds: Math.round((Date.now() - busy.since) / 1000) } : null,
    };
  }
  const list = () => ids().reverse().slice(0, 30).map(id => { const m = readLines(file(id))[0]; return m && { id, title: m.text.slice(0, 90), atLocal: m.atLocal }; }).filter(Boolean);

  const asHistory = m => {
    if (m.from === 'you') return `Person: ${m.text}`;
    if (m.kind === 'problem') return '';
    let s = `You: ${m.text}`;
    if (m.blocks) s += `\n(Shown with it: ${JSON.stringify(m.blocks).slice(0, 4000)})`;
    if (m.draft) try { const d = drafts.load(cfg, m.draft); s += `\n(Your draft for ${d.files.map(f => f.file).join(', ')}; it is now ${d.status}. New wording proposed: ${JSON.stringify(m.edits?.map(e => ({ file: e.file, new_text: e.new_text }))).slice(0, 4000)})`; } catch { /* draft file gone */ }
    return s;
  };

  function ask(text, threadId) {
    text = typeof text === 'string' ? text.trim() : '';
    if (!text) throw new Refused('Type something first.');
    if (text.length > 4000) throw new Refused('That is a bit long. Keep it under 4,000 characters.');
    if (busy) throw new Refused('Still working on your last message. Give it a moment, or press Stop.', 409, 'busy');
    if (threadId && !fs.existsSync(file(threadId))) throw new Refused('No such conversation.', 404);
    const id = threadId || newId();
    const earlier = threadId ? readLines(file(id)) : [];
    let v = null; try { v = view(cfg); } catch { /* the raw checklist still goes along */ }
    let hist = earlier.slice(-12).map(asHistory).filter(Boolean);
    while (hist.join('').length > 24000) hist = hist.slice(1);
    const now = stamp();
    const { prompt, inlined } = promptFor(cfg, v, hist, text, now.atLocal);
    addLine(file(id), { id: newId(), ...now, from: 'you', text, ...(cfg.practice && { practice: true }) });

    const started = Date.now();
    const call = run(cfg, prompt, step => { if (busy) busy.step = step; });
    busy = { threadId: id, step: 'Thinking it through', since: started, stop: call.stop };
    const say = rec => addLine(file(id), { id: newId(), ...stamp(), from: 'claude', seconds: Math.round((Date.now() - started) / 100) / 10, ...rec });
    call.done.then(({ out, opened, searched }) => {
      // Show a file only if it was really in front of Claude: sent with the question, opened, or searched.
      const seen = n => inlined.includes(n) || opened.includes(n) || searched.some(s => n === s || n.startsWith(s + '/'));
      const exists = n => { try { readablePath(cfg, n); return true; } catch { return false; } };
      const files = [...new Set((out.files || []).map(f => String(f).replace(/^\.\//, '')))].filter(n => (n === CHECKLIST || exists(n)) && seen(n));
      const rec = { kind: out.kind, text: out.reply, files, inFiles: out.in_files !== false };
      const { blocks, dropped } = checkBlocks(out.blocks);
      if (blocks.length) rec.blocks = blocks;
      if (dropped) rec.dropped = dropped;
      if (out.kind === 'draft') {
        try {
          const d = drafts.create(cfg, out.edits);
          for (const m of readLines(file(id))) if (m.draft) try { if (drafts.load(cfg, m.draft).status === 'open') drafts.close(cfg, m.draft, 'replaced'); } catch { /* already closed */ }
          rec.draft = d.id; rec.edits = out.edits;
        } catch (e) {
          if (!(e instanceof Refused)) throw e;
          return say({ kind: 'problem', code: 'draft', text: `Claude's draft couldn't be used: ${e.message} Nothing was changed. You can ask again.` });
        }
      }
      say(rec);
    }).catch(e => say({ kind: 'problem', code: e.code || 'failed', text: e instanceof ClaudeFailed ? e.message : 'Something went wrong while answering. Your message is saved, so you can ask again.' }))
      .catch(e => console.error('could not save a reply:', e.code || e.name))
      .finally(() => { busy = null; });
    return id;
  }
  const summaryFor = draftId => { for (const id of ids().reverse()) { const m = readLines(file(id)).find(x => x.draft === draftId); if (m) return m.text; } return ''; };
  return { get, list, ask, summaryFor, stop: () => busy?.stop(), latest: () => ids().at(-1) || null };
}
