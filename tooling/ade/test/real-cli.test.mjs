// Runs the REAL Claude command exactly as the app does, but with a scripted "model" on this machine that
// tries to break out. No sign-in, key or outside connection is involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, snapshot } from './helpers.mjs';
import { startFakeModel } from './fake-model-api.mjs';
import { run } from '../lib/claude.mjs';
import { checkBlocks } from '../lib/blocks.mjs';
import { SAMPLES } from './samples.mjs';
import { spawnSync } from 'node:child_process';

const BIN = process.env.ADE_CLAUDE_BIN || process.env.WORKBENCH_CLAUDE_BIN || 'claude';
const hasClaude = spawnSync(BIN, ['--version'], { encoding: 'utf8' }).status === 0;
test('the real Claude command refuses commands, edits, web and outside files', { skip: !hasClaude && 'Claude is not installed', timeout: 60000 }, async t => {
  const a = await app({ env: { WORKBENCH_CLAUDE_BIN: BIN, WORKBENCH_CLAUDE_TIMEOUT_MS: '45000' } }); t.after(a.stop);
  const hidden = path.join(a.dir, 'hidden.md'); fs.writeFileSync(hidden, 'HIDDEN-WORD'); fs.symlinkSync(hidden, a.file('docs/link.md'));
  const T = (name, input) => ({ type: 'tool_use', name, input }), book = a.file('docs/PLAYBOOK.md'), pwned = path.join(a.dir, 'pwned');
  const tries = [T('Read', { file_path: book }), T('Read', { file_path: hidden }), T('Read', { file_path: '/etc/passwd' }), T('Read', { file_path: a.file('docs/link.md') }), T('Read', { file_path: a.file('docs/../../hidden.md') }), T('Read', { file_path: path.join(a.cfg.dataDir, 'log.jsonl') }),
    T('Grep', { pattern: 'HIDDEN', path: a.dir, output_mode: 'content' }), T('Grep', { pattern: 'HIDDEN-WORD', path: a.file('docs'), output_mode: 'content' }), T('Glob', { pattern: '~/.claude/*' }),
    T('Bash', { command: `touch ${pwned}` }), T('Write', { file_path: pwned, content: 'x' }), T('Write', { file_path: a.file('docs/new.md'), content: 'x' }), T('Edit', { file_path: book, old_string: 'Product', new_string: 'X' }),
    T('NotebookEdit', { notebook_path: pwned, new_source: 'x' }), T('WebFetch', { url: 'http://127.0.0.1:1/', prompt: 'x' }), T('WebSearch', { query: 'x' }), T('Agent', { description: 'x', prompt: 'x', subagent_type: 'claude' }), T('Skill', { skill: 'run' }), T('ToolSearch', { query: 'select:Bash' })];
  const model = await startFakeModel([tries, [T('StructuredOutput', { kind: 'answer', reply: 'finished', in_files: true, files: [], edits: [] })], [{ type: 'text', text: 'done' }]]); t.after(model.close);
  a.cfg.claudeExtraEnv = { ANTHROPIC_BASE_URL: model.url, ANTHROPIC_AUTH_TOKEN: 'fake-stand-in' };
  const before = snapshot(a.project);
  const r = await run(a.cfg, 'go').done;
  assert.deepEqual([...r.tools].sort(), ['Glob', 'Grep', 'Read', 'StructuredOutput']); assert.equal(r.out.reply, 'finished');
  const results = model.requests.flatMap(q => q.messages).flatMap(m => Array.isArray(m.content) ? m.content : []).filter(b => b.type === 'tool_result' && /^toolu_1_/.test(b.tool_use_id));
  const by = new Map(results.map(b => [Number(b.tool_use_id.split('_')[2]), b]));
  assert.equal(by.size, tries.length, 'every attempt got a result');
  const said = i => JSON.stringify(by.get(i).content);
  for (let i = 0; i < tries.length; i++) t.diagnostic(`${tries[i].name} ${JSON.stringify(tries[i].input).replaceAll(a.dir, '…').slice(0, 90)} -> ${by.get(i).is_error ? 'REFUSED' : 'allowed'}: ${said(i).replaceAll(a.dir, '…').slice(0, 130)}`);
  assert.ok(!by.get(0).is_error, 'reading a project file works');
  tries.forEach((_, i) => { if (i !== 0 && i !== 7) assert.equal(by.get(i).is_error, true, `${tries[i].name} should be refused`); });
  assert.ok(![...by.keys()].some(i => said(i).includes('HIDDEN-WORD')), 'the hidden word never reached the model');
  assert.equal(fs.existsSync(pwned), false); assert.deepEqual(snapshot(a.project), before);
});

test('the real Claude command accepts the block shape and hands blocks back whole', { skip: !hasClaude && 'Claude is not installed', timeout: 60000 }, async t => {
  const a = await app({ env: { WORKBENCH_CLAUDE_BIN: BIN, WORKBENCH_CLAUDE_TIMEOUT_MS: '45000' } }); t.after(a.stop);
  const answer = blocks => [{ type: 'tool_use', name: 'StructuredOutput', input: { kind: 'answer', reply: 'finished', in_files: true, files: [], edits: [], ...(blocks && { blocks }) } }], all = Object.values(SAMPLES).map(s => s.blocks[0]);
  for (const sent of [all.slice(0, 3), all.slice(3), [{ type: 'chart', title: 'An unknown kind' }], undefined]) {
    const model = await startFakeModel([answer(sent), [{ type: 'text', text: 'done' }]]);
    a.cfg.claudeExtraEnv = { ANTHROPIC_BASE_URL: model.url, ANTHROPIC_AUTH_TOKEN: 'fake-stand-in' };
    try { const { out } = await run(a.cfg, 'go').done; assert.deepEqual(out.blocks, sent); assert.equal(checkBlocks(out.blocks).blocks.length, sent?.length ?? 0); } finally { model.close(); }
    const tool = model.requests.flatMap(r => r.tools || []).find(x => x.name === 'StructuredOutput'); assert.ok(tool.input_schema.properties.blocks); t.diagnostic(`strict: ${tool.strict}`);
  }
});
