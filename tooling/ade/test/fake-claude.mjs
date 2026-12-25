#!/usr/bin/env node
// Stands in for the Claude command in tests. Same output shape as the real one; replies are canned by keyword.
import fs from 'node:fs';
import { SAMPLES } from './samples.mjs';
const prompt = fs.readFileSync(0, 'utf8');
const msg = prompt.split("## The person's new message\n").at(-1);
const out = o => process.stdout.write(JSON.stringify(o) + '\n');
if (process.env.FAKE_LOG || process.env.TMPDIR?.includes('data-test')) fs.appendFileSync(process.env.TMPDIR + '/fake-calls.jsonl', JSON.stringify({ argv: process.argv.slice(2), prompt, env: Object.keys(process.env), cwd: process.cwd() }) + '\n');
const tools = msg.includes('EXTRA-TOOL') ? ['Read', 'Bash'] : ['Glob', 'Grep', 'Read', 'StructuredOutput'];
out({ type: 'system', subtype: 'init', tools, mcp_servers: msg.includes('EXTRA-MCP') ? [{ name: 'x' }] : [] });
const reply = o => { out({ type: 'result', is_error: false, structured_output: { kind: 'answer', reply: '', in_files: true, files: [], edits: [], ...o } }); process.exit(0); };
const draft = edits => reply({ kind: 'draft', reply: 'Here is that change to look over.', files: ['checklist.json'], edits });
const docs = prompt.match(/- docs\/ is at (.*)/)[1];
// Whatever a test wrote to blocks.json comes back as the reply's blocks, untouched.
if (msg.includes('SHOW-BLOCKS')) reply({ reply: 'Here it is.', files: ['checklist.json'], blocks: JSON.parse(fs.readFileSync(process.env.TMPDIR + '/blocks.json', 'utf8')) });
for (const s of Object.values(SAMPLES)) if (msg === s.ask) reply({ reply: s.reply, files: ['checklist.json', 'docs/CURRENT.md'], blocks: s.blocks });
if (msg === 'Go with: 20–100 doors') draft([{ file: 'checklist.json', old_text: 'with about 20–150 doors, we handle', new_text: 'with about 20–100 doors, we handle' }]);
if (msg.startsWith('Go with: ')) reply({ reply: 'Then the sentence simply says "For property managers". Tell me to draft it when you are ready.', files: ['checklist.json'] });
if (msg.includes('HANG')) await new Promise(r => setTimeout(r, 60000));
if (msg.includes('SLOW')) await new Promise(r => setTimeout(r, 2500));
if (msg.includes('CRASH')) process.exit(3);
if (msg.includes('GARBAGE')) { process.stdout.write('not json at all\n'); process.exit(0); }
if (msg.includes('SIGNED-OUT')) { out({ type: 'result', is_error: true, api_error: 'no_credential', result: 'Not logged in · Please run /login' }); process.exit(1); }
if (msg.includes('EDITS:')) draft(JSON.parse(msg.split('EDITS:')[1]));
if (/change box 2's name to/i.test(msg)) { const n = msg.match(/name to "?([^"\n]+?)"?\.?$/i)[1]; draft([{ file: 'checklist.json', old_text: '"name": "Core flow"', new_text: `"name": ${JSON.stringify(n)}` }]); }
if (/draft the change i asked for/i.test(msg)) draft([
  { file: 'checklist.json', old_text: 'with about 20–150 doors, we handle', new_text: 'with about 20–100 doors, we handle' },
  { file: 'docs/CURRENT.md', old_text: '> For property managers with about 20–150 doors, we handle', new_text: '> For property managers with about 20–100 doors, we handle' }]);
if (msg.includes('SCRIPT')) reply({ reply: 'Hi <img src=x onerror="window.pwned=1"><script>window.pwned=1</script> [x](javascript:window.pwned=1) **ok**' });
if (/colou?r|phone number/i.test(msg)) reply({ in_files: false, reply: "I looked in the brief and the plan, and neither mentions it." });
if (msg.includes('CLAIMS')) reply({ reply: 'Claimed.', files: ['docs/PLAYBOOK.md', 'docs/nope.md', '../../etc/passwd', 'checklist.json'] });
out({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: docs + '/PLAYBOOK.md' } }] } });
reply({ reply: '**Box 1** is waiting on you: say yes to the promise, or change it.\n\nAfter that comes **box 2**, one ordinary repair and one emergency walked through step by step.', files: ['checklist.json', 'docs/CURRENT.md', 'docs/PLAYBOOK.md'] });
