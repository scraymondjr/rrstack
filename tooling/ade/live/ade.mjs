#!/usr/bin/env node
// What a product's lead agent runs to hand out work. It works from any coding agent that can run a command.
//   ade.mjs status                                 what is going on in this product
//   ade.mjs work "<title>" "<task>" [agent|model]   start an agent on a task, in its own copy of the repo
//        --why "<one plain sentence>" --after "<what must come first>"   kept with the task, for the owner to see
//   ade.mjs why <id>                               where a task or checklist of yours came from
//   ade.mjs look <id>                              an agent's screen
//   ade.mjs tell <id> "<message>"                   answer or correct an agent
//   ade.mjs blocks                                 the pieces a step for the owner can be built from
//   ade.mjs ask <file.json>                        give the owner steps to do by hand
//   ade.mjs launch                                 ask the owner to put the newest version online
//   ade.mjs change <step id> <file.json>, remove <id>, answers [list id]
import fs from 'node:fs';
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? undefined : args.splice(i, 2)[1]; }, why = opt('--why'), after = opt('--after'); let [cmd, a, b, c] = args; const { ADE_URL = 'http://127.0.0.1:4750', ADE_KEY = '' } = process.env;
try { if (cmd === 'ask') a = fs.readFileSync(a, 'utf8'); if (cmd === 'change') b = fs.readFileSync(b, 'utf8'); } catch { console.error('That file could not be read.'); process.exit(1); }
const r = await fetch(ADE_URL + '/agent', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ADE_KEY}` }, body: JSON.stringify({ cmd, a, b, c, why, after }) }).catch(() => null);
if (!r) { console.error('The ADE is not running.'); process.exit(1); }
console.log(await r.text()); process.exit(r.ok ? 0 : 1);
