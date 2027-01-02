#!/usr/bin/env node
// What a product's lead agent runs to hand out work. It works from any coding agent that can run a command.
//   ade.mjs status                                 what is going on in this product
//   ade.mjs work "<title>" "<task>" [agent|model]   start an agent on a task, in its own copy of the repo
//   ade.mjs look <id>                              an agent's screen
//   ade.mjs tell <id> "<message>"                   answer or correct an agent
//   ade.mjs blocks                                 the pieces a step for the owner can be built from
//   ade.mjs ask <file.json>                        give the owner steps to do by hand
//   ade.mjs launch                                 ask the owner to put the newest version online
//   ade.mjs note_choice "<what>" "<why>" "<turned down>" "<based on, with commas between>"   show the owner a real choice. Any agent can, without a key; ADE_RUN says which work
//   ade.mjs change <step id> <file.json>, remove <id>, answers [list id]
import fs from 'node:fs';
let [cmd, a, b, c] = process.argv.slice(2); const { ADE_URL = 'http://127.0.0.1:4750', ADE_KEY = '' } = process.env;
try { if (cmd === 'ask') a = fs.readFileSync(a, 'utf8'); if (cmd === 'change') b = fs.readFileSync(b, 'utf8'); } catch { console.error('That file could not be read.'); process.exit(1); }
if (cmd === 'note_choice') {
  const [, what, why, instead_of, based = ''] = process.argv.slice(2), x = { what, why, ...(instead_of && { instead_of }), based_on: based.split(',').map(s => s.trim()).filter(Boolean), ...(process.env.ADE_RUN && { run: process.env.ADE_RUN }) };
  if (ADE_KEY) [a, b, c] = [JSON.stringify(x)];
  else {
    const m = await fetch(ADE_URL + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: cmd, arguments: x } }) }).then(r => r.json()).catch(() => null);
    console[m?.result && !m.result.isError ? 'log' : 'error'](m?.result?.content[0].text || 'The ADE is not running.'); process.exit(m?.result && !m.result.isError ? 0 : 1);
  }
}
const r = await fetch(ADE_URL + '/agent', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ADE_KEY}` }, body: JSON.stringify({ cmd, a, b, c }) }).catch(() => null);
if (!r) { console.error('The ADE is not running.'); process.exit(1); }
console.log(await r.text()); process.exit(r.ok ? 0 : 1);
