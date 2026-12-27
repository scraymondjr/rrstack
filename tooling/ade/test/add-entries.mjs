// One of several writers in the concurrency test: waits for the start signal, then adds its entries as fast as it can.
import { addEntry } from '../lib/activity.mjs';

const [who, count, dataDir, stateFile] = process.argv.slice(2);
process.stdout.write('ready');
process.stdin.once('data', () => {
  // Lengths run from a few bytes to several disk pages, because a long line is the likeliest to be split.
  for (let i = 0; i < Number(count); i++) addEntry({ dataDir, stateFile }, { actor: 'agent', name: `writer-${who}`, what: `entry ${i}`, why: '字'.repeat((i * 97) % 4000) });
  process.exit(0);
});
