#!/usr/bin/env node
// What a product's lead agent runs to hand out work. It works from any coding agent that can run a command.
//   ade.mjs status                                 what is going on in this product
//   ade.mjs work "<title>" "<task>" [agent|model]   start an agent on a task, in its own copy of the repo
//   ade.mjs look <id>                              an agent's screen
//   ade.mjs tell <id> "<message>"                   answer or correct an agent
//   ade.mjs blocks                                 the pieces a step for the owner can be built from
//   ade.mjs ask <file.json>                        give the owner steps to do by hand
//   ade.mjs launch                                 ask the owner to put the newest version online
//   ade.mjs note_choice <file.json>                keep a choice you made, with its reason, for the owner. - reads it from standard input
//   ade.mjs change <step id> <file.json>, remove <id>, answers [list id]
import fs from 'node:fs';
let [cmd, a, b, c] = process.argv.slice(2); const { ADE_URL = 'http://127.0.0.1:4750', ADE_KEY = '' } = process.env;
try { if (cmd === 'ask' || cmd === 'note_choice') a = fs.readFileSync(a === '-' ? 0 : a, 'utf8'); if (cmd === 'change') b = fs.readFileSync(b, 'utf8'); } catch { console.error('That file could not be read.'); process.exit(1); }
const r = await fetch(ADE_URL + '/agent', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ADE_KEY}` }, body: JSON.stringify({ cmd, a, b, c }) }).catch(() => null);
if (!r) { console.error('The ADE is not running.'); process.exit(1); }
console.log(await r.text()); process.exit(r.ok ? 0 : 1);
