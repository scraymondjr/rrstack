// The activity log from the command line. Uses the same settings as the server.
import { parseArgs } from 'node:util';
import { loadConfig } from './lib/config.mjs';
import { Refused } from './lib/files.mjs';
import { addEntry, searchEntries } from './lib/activity.mjs';

const USAGE = `Usage:
  node log.mjs add --actor person|agent|rule --what TEXT [--why TEXT] [--name NAME]
                   [--project NAME] [--session ID] [--commit ID] [--file PATH]... [--json]
  node log.mjs search [WORDS] [--actor person|agent|rule] [--name NAME] [--project NAME]
                      [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--json]
  node log.mjs correct ID --actor person|agent|rule --what TEXT [the same options as add]

Dates are UTC, and both ends count. For text that starts with a dash, write --why="- like this". The actor is whatever the caller says it is. It does not prove who ran the command.`;

const s = { type: 'string' }, json = { type: 'boolean' };
const WRITE = { actor: s, name: s, what: s, why: s, project: s, session: s, commit: s, file: { type: 'string', multiple: true }, json };
const COMMANDS = { add: WRITE, correct: WRITE, search: { actor: s, name: s, project: s, from: s, to: s, json } };

// Entries can come from agents, so nothing in them may move the cursor, reorder text or fake another line.
const plain = t => t.replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ');
function show(e) {
  const links = [e.links.session && `session ${e.links.session}`, e.links.commit && `commit ${e.links.commit}`, ...(e.links.files || []).map(f => `file ${f}`)].filter(Boolean);
  return [
    // What the caller typed (name, project) comes last, so it can't pass for how the record was made or its marks.
    `${e.atLocal}  via ${e.via}  [${e.id}]${e.correctedBy ? `  CORRECTED by ${e.correctedBy.join(', ')}` : ''}${e.undoneBy ? `  UNDONE by ${e.undoneBy}` : ''}  ${e.actor.type}${e.actor.name ? ` (${e.actor.name})` : ''}  ${e.project || 'unknown project'}`,
    e.what, e.why && `Why: ${e.why}`, links.length && `Links: ${links.join(', ')}`, e.corrects && `Corrects: ${e.corrects}`,
  ].filter(Boolean).map((l, i) => (i ? '  ' : '') + plain(l)).join('\n');
}

function main([command, ...args]) {
  if (command === '--help' || command === '-h') return USAGE;
  if (!Object.hasOwn(COMMANDS, command ?? '')) throw new Refused(`Choose add, search or correct.\n\n${USAGE}`);
  const { values: { json, file, ...v }, positionals } = parseArgs({ args, options: COMMANDS[command], allowPositionals: true });
  if (command === 'search') {
    const found = searchEntries(loadConfig(), { ...v, words: positionals.join(' ') });
    return json ? JSON.stringify(found, null, 2) : found.map(show).join('\n\n') || 'No entries found.';
  }
  const ids = command === 'correct' ? 1 : 0;
  if (positionals.length < ids) throw new Refused('Give the ID of the entry to correct. Nothing was written.');
  if (positionals.length > ids) throw new Refused(`Unexpected words: ${positionals.slice(ids).join(' ')}. Put quotes around text with spaces. Nothing was written.`);
  const entry = addEntry(loadConfig(), { ...v, files: file, ...(ids && { corrects: positionals[0] }) });
  return json ? JSON.stringify(entry, null, 2) : show(entry);
}

process.umask(0o077);
try { console.log(main(process.argv.slice(2))); }
catch (e) {
  const usage = e.code?.startsWith?.('ERR_PARSE_ARGS');
  if (!(e instanceof Refused) && !usage) throw e;
  console.error(usage ? `${e.message.split(/\.\s/)[0]}. Nothing was written. See node log.mjs --help.` : e.message); process.exitCode = 1;
}
