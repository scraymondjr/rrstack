// What every agent is doing right now, read from the records Claude Code keeps of each chat and of the helpers a chat starts.
// Only looks. Each record is read once, then only what was added to it.
import fs from 'node:fs';
import path from 'node:path';
import { herdr } from './harness.mjs';

const MINUTE = 60_000, WINDOW = 180, GAP = 4, FIRST = 12_000_000; // minutes shown, the longest pause inside one bar, and how much of an old record is read
export const slug = d => d.replace(/[^A-Za-z0-9]/g, '-'); // how Claude Code names its chat folders
const base = f => String(f || '').split('/').filter(Boolean).at(-1) || '', cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'a web page'; } };
/** What a tool call means, in words. */
export function doing(name, i = {}) {
  const tool = String(name || 'a tool').replace(/^mcp__.*?__/, '').replace(/_/g, ' ');
  return cut({ Bash: i.description || 'Running a command', Read: `Reading ${base(i.file_path)}`, Edit: `Changing ${base(i.file_path)}`, Write: `Writing ${base(i.file_path)}`, NotebookEdit: `Changing ${base(i.notebook_path)}`, Grep: 'Searching the files', Glob: 'Looking for files', WebSearch: `Searching the web: ${i.query || ''}`, WebFetch: `Reading ${host(i.url)}`, Agent: `Starting a helper: ${i.description || ''}`, Task: `Starting a helper: ${i.description || ''}`, SendMessage: 'Writing to another agent', Skill: `Using the ${i.skill || ''} skill`, ToolSearch: 'Looking for a tool', AskUserQuestion: 'Asking you a question', Workflow: 'Running a workflow' }[name] || `Using ${tool}`, 140);
}
/** The whole lines added to a record since the last look, up to a size. `r` keeps how far it was read and the piece of a line left over. */
export function added(file, r, to) {
  const fd = fs.openSync(file, 'r'), b = Buffer.alloc(to - r.at); let n; try { n = fs.readSync(fd, b, 0, b.length, r.at); } finally { fs.closeSync(fd); }
  const all = Buffer.concat([r.rest, b.subarray(0, n)]), end = all.lastIndexOf(10) + 1; r.at += n; r.rest = all.length - end > 20e6 ? Buffer.alloc(0) : Buffer.from(all.subarray(end)); return all.subarray(0, end).toString('utf8').split('\n');
}
/** Minutes with something in them, as bars of [first, last]. */
export function bars(minutes) { const L = []; for (const m of [...minutes].sort((a, b) => a - b)) if (L.length && m - L.at(-1)[1] <= GAP) L.at(-1)[1] = m; else L.push([m, m]); return L; }

export function makeAgents(cfg, find = async t => (await herdr.get(t))?.foreground?.pid) {
  const R = new Map(), names = new Map(); // R: what is known of each record, by file
  function read(file) {
    let s; try { s = fs.statSync(file); } catch { return null; }
    let r = R.get(file); if (!r || s.size < r.at) R.set(file, r = { at: Math.max(0, s.size - FIRST), rest: Buffer.alloc(0), minutes: new Set(), now: '', ended: false, pending: false, heard: new Map() });
    if (s.size > r.at) {
      const since = Date.now() - WINDOW * MINUTE;
      for (const l of added(file, r, s.size)) {
        let j; try { j = JSON.parse(l); } catch { continue; } const t = Date.parse(j?.timestamp), m = j?.message; if (!(t > since)) continue;
        if (j.type === 'assistant' || j.type === 'user') r.minutes.add(Math.floor(t / MINUTE));
        if (j.type === 'assistant' && Array.isArray(m?.content)) { const T = m.content.filter(c => c?.type === 'tool_use'); if (T.length) r.now = doing(T.at(-1).name, T.at(-1).input || {}); r.pending = T.length > 0; r.ended = !T.length && !!m.stop_reason && m.stop_reason !== 'tool_use'; }
        else if (j.type === 'user' || j.attachment?.type === 'queued_command') { // a message that came while the chat was working is kept as a queued one
          const said = j.type === 'user' ? m?.content : j.attachment.prompt, L = typeof said === 'string' ? [said] : Array.isArray(said) ? said.filter(c => c?.type === 'text').map(c => String(c.text)) : []; if (j.type === 'user') { r.pending = false; r.ended = L.some(s => s.startsWith('[Request interrupted')); }
          for (const s of L) { const x = /^\s*(?:<pasted_content[^>]*>\s*)?<hc from="([\w-]{1,20})[ "]/.exec(s); if (x) r.heard.set(x[1], t); }
        }
      }
    }
    const old = Math.floor(Date.now() / MINUTE) - WINDOW; for (const m of r.minutes) if (m < old) r.minutes.delete(m); for (const [k, t] of r.heard) if (t < old * MINUTE) r.heard.delete(k);
    return { ...r, touched: s.mtimeMs };
  }
  const nameOf = f => { if (!names.has(f)) try { names.set(f, cut(JSON.parse(fs.readFileSync(f.replace(/\.jsonl$/, '.meta.json'), 'utf8')).description, 80) || 'Helper'); } catch { return 'Helper'; } return names.get(f); };
  /** A helper leaves no mark when it is stopped, so a silent one counts as finished: after 10 minutes in a tool, or 3 without one. */
  function helpers(dir) {
    let L = []; try { L = fs.readdirSync(dir).filter(f => f.endsWith('.jsonl')); } catch { return []; }
    return L.map(f => path.join(dir, f)).flatMap(f => {
      let s; try { s = fs.statSync(f); } catch { return []; } if (s.mtimeMs < Date.now() - WINDOW * MINUTE) { R.delete(f); return []; }
      const r = read(f); return r?.minutes.size ? [{ id: path.basename(f, '.jsonl'), name: nameOf(f), now: r.now, bars: bars(r.minutes), on: !r.ended && Date.now() - r.touched < (r.pending ? 10 : 3) * MINUTE }] : [];
    }).sort((a, b) => b.on - a.on || b.bars.at(-1)[1] - a.bars.at(-1)[1]);
  }
  // Terminals are used again, so a message from before the chat now in one began is not that chat's.
  // Chats sign what they write to each other with their terminal. Which process sits in it is looked up once a minute, only for terminals that were named.
  const sits = new Map(); const who = t => { const x = sits.get(t); if (!x || Date.now() - x.at > MINUTE) { const y = { pid: x?.pid, at: Date.now() }; sits.set(t, y); find(t).then(pid => { y.pid = pid; }, () => { y.pid = undefined; }); } return sits.get(t).pid; };
  return {
    /** Every open chat that did something in the last hours, its helpers, and who wrote to whom. */
    view({ chats }, runs) {
      const seen = new Map(), L = chats.flatMap(c => {
        const f = path.join(cfg.chats, slug(c.dir), c.id + '.jsonl'), at = fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs, r = at && (c.state === 'Working' || at > Date.now() - WINDOW * MINUTE) && read(f) || { minutes: new Set(), heard: new Map(), now: '' }; for (const [from, t] of r.heard) seen.set(`${from} ${c.id}`, { pid: who(from), to: c.id, at: t });
        const H = helpers(path.join(cfg.chats, slug(c.dir), c.id, 'subagents')), state = c.state === 'Idle' && H.some(h => h.on) ? 'Working' : c.state, on = state === 'Working';
        return on || r.minutes.size ? [{ id: c.id, p: c.p, name: c.name, state, now: on ? r.now : '', bars: bars(r.minutes), helpers: H }] : [];
      }).sort((a, b) => (b.state === 'Working') - (a.state === 'Working') || (b.state === 'Asks you') - (a.state === 'Asks you') || (b.bars.at(-1)?.[1] || 0) - (a.bars.at(-1)?.[1] || 0));
      const used = new Set(chats.map(c => c.id)); for (const f of R.keys()) if (![...used].some(id => f.includes(id))) { R.delete(f); names.delete(f); } // closed chats are forgotten
      const cloud = runs.filter(r => ['starting', 'working'].includes(r.state)).map(r => ({ id: r.id, p: r.p, name: r.title, who: r.who, at: r.at, url: /^https:\/\//.test(r.url) ? r.url : '' }));
      const talks = [...seen.values()].flatMap(t => { const a = t.pid && chats.find(x => x.pid === t.pid); return a && !(a.since > t.at) && a.id !== t.to && [a.id, t.to].every(id => L.some(x => x.id === id)) ? [{ from: a.id, to: t.to, at: t.at }] : []; });
      return { minute: Math.floor(Date.now() / MINUTE), window: WINDOW, chats: L, runs: cloud, talks, working: L.reduce((n, c) => n + (c.state === 'Working') + c.helpers.filter(h => h.on).length, 0) + cloud.length };
    },
  };
}
