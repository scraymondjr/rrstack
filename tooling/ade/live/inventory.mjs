// What outside services each product uses, the account each runs under, and its plan.
// Facts come from the repo, from a read-only lookup on this computer, and from what the person or an agent wrote down.
// What is not known says so. A plan is never guessed, and no key, token or secret is ever read, kept or shown.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { publicUrl } from './live.mjs';
import { plainLink } from './blocks.mjs';
import { madeBy } from './outside.mjs';

const FRESH = 120_000, SLOW = 10_000;
const NEEDS = ['HOME', 'PATH', 'USER', 'LANG', 'TMPDIR', 'XDG_CONFIG_HOME', 'HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'NO_PROXY', 'no_proxy', 'NODE_EXTRA_CA_CERTS']; // to find who is signed in, and to reach Cloudflare

// The token patterns of bin/check-privacy, plus any long word that mixes capitals, small letters and digits as keys do
const KEY = [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/, /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, /\b(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{36}\b/, /\bgithub_pat_[A-Za-z0-9_]{22,}\b/, /\bsk-(?:proj-|ant-)?[A-Za-z0-9\-_]{20,}\b/, /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, /\b(?:sk|rk)_live_[0-9a-zA-Z]{16,}\b/, /\bAIza[0-9A-Za-z\-_]{35}\b/, /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, // privacy-allow: this line is the secret check itself
];
export const SECRET = [...KEY,
  /\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s/:]+:[^\s/@]+@/i, /\b(?:api[_-]?key|api[_-]?secret|secret[_-]?key|access[_-]?token|auth[_-]?token|token|secret|password|passwd)\b\s*[:=]\s*['"]?[^\s'",}{]{8,}/i,
  /(?<![\w+/=-])(?=[\w+/=-]*\d)(?=[\w+/=-]*[a-z])(?=[\w+/=-]*[A-Z])[\w+/=-]{24,}/, /\b[0-9a-f]{48,}\b/i];
/** A key by its own mark, such as the first letters a service gives its keys. Nothing else looks like this. */
export const isKey = s => KEY.some(re => re.test(String(s || '')));
export const looksSecret = s => SECRET.some(re => re.test(String(s || '')));

const ID = /^[0-9a-f]{32}$/;
/** Only account names and IDs are kept from `wrangler whoami`. The email, token type and permissions it prints are dropped. */
export function whoami(text) {
  const t = String(text).replace(/\x1b\[[0-9;]*m/g, ''), accounts = [];
  for (const l of t.split('\n')) { const m = l.match(/^\s*[│|]\s*(.+?)\s*[│|]\s*([0-9a-f]{32})\s*[│|]\s*$/); if (m && !accounts.some(a => a.id === m[2])) accounts.push({ name: m[1].slice(0, 100), id: m[2] }); }
  if (accounts.length) return { in: true, accounts };
  if (/not (?:authenticated|logged in)|wrangler login/i.test(t)) return { in: false, accounts };
  throw new Error('Wrangler gave an answer it could not read');
}

const inside = (root, f) => { try { const r = fs.realpathSync(root), x = fs.realpathSync(path.resolve(root, f)); return x.startsWith(r + path.sep) ? x : ''; } catch { return ''; } };
/** The product's own wrangler, if it was installed here and not committed to the repo. It is run with this Node, never as a script the repo provides. */
function ownWrangler(p) {
  for (const d of [...new Set([p.dir, p.repoDir].filter(Boolean))]) {
    const pkg = inside(d, 'node_modules/wrangler'); if (!pkg) continue;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8')), bin = typeof j.bin === 'string' ? j.bin : j.bin?.wrangler, file = j.name === 'wrangler' && bin && inside(pkg, bin);
      if (!file) continue;
      const tracked = new Promise(ok => execFile('git', ['-C', d, 'ls-files', '--', 'node_modules'], { timeout: 5000 }, (e, out) => ok(e || !!String(out).trim())));
      return { file, tracked };
    } catch { /* not a package */ }
  }
  return null;
}

/** The account_id a wrangler file names, read as text. Only files inside the product are read. */
function accountIn(dir, f) { const real = inside(dir, f); if (!real) return ''; try { const t = fs.readFileSync(real, 'utf8').slice(0, 200_000); return (t.match(/^\s*account_id\s*=\s*["']([0-9a-f]{32})["']/m) || t.match(/"account_id"\s*:\s*"([0-9a-f]{32})"/) || [])[1] || ''; } catch { return ''; } }

export function makeInventory(cfg, { edits, limit = SLOW }) {
  const kept = new Map(), quiet = path.join(cfg.data, 'empty'); // a folder with nothing in it, so wrangler reads no repo's files
  /** Ask one wrangler who is signed in. One answer is kept for a short while. */
  function lookup(cmd, args, env = process.env) {
    const key = JSON.stringify([cmd, args]), k = kept.get(key); if (k && Date.now() - k.at < FRESH) return k.job;
    fs.mkdirSync(quiet, { recursive: true, mode: 0o700 });
    const job = new Promise(ok => execFile(cmd, [...args, 'whoami'], { cwd: quiet, timeout: limit, killSignal: 'SIGKILL', maxBuffer: 1e6, env: { ...env, NO_COLOR: '1', FORCE_COLOR: '0', WRANGLER_SEND_METRICS: 'false' } }, (e, out) => {
      const at = Date.now(); // nothing it printed is passed on, apart from account names and IDs
      if (e?.code === 'ENOENT') return ok({ at, none: true, why: 'Wrangler is not installed on this computer' });
      if (e?.killed) return ok({ at, why: `Wrangler did not answer in ${limit / 1000} seconds` });
      try { return ok({ at, ...whoami(out) }); } catch { return ok({ at, why: 'The lookup did not finish' }); }
    }));
    kept.set(key, { at: Date.now(), job }); return job;
  }
  // A product's own copy could be anything that was put in that folder, so it gets no keys. When a key is how this computer signs in, only the wrangler installed on it is asked
  async function cloudflare(p) {
    const own = ownWrangler(p), usable = own && !(await own.tracked), keyed = Object.keys(process.env).some(k => /^(CLOUDFLARE|CF)_API_/.test(k));
    if (usable && !keyed) return lookup(process.execPath, [own.file], Object.fromEntries(NEEDS.filter(k => process.env[k]).map(k => [k, process.env[k]])));
    const w = await lookup('wrangler', []);
    return w.none && usable ? { ...w, why: 'A Cloudflare API key is set, so this product\'s own wrangler was not asked. No other wrangler is installed on this computer' } : w;
  }

  return {
    /** Every outside service of one product, one row each. Runs the lookups only when asked. */
    async look(p) {
      const now = Date.now(), found = {}; for (const h of p.hosts || []) (found[h.name] ||= []).push(h.file);
      const typed = edits.services().filter(x => x.p === p.id), unknown = { text: 'Not known', from: '', at: 0 };
      const rows = await Promise.all(Object.entries(found).map(async ([service, files]) => {
        const r = { service, found: files, purpose: { text: 'Runs it', from: `Set up in ${files.join(', ')}`, at: now }, account: null, accounts: [], plan: null, url: '' };
        if (service !== 'Cloudflare Workers') return { ...r, account: { text: 'Not known', from: 'Not looked up', at: 0 } };
        const ids = [...new Set(files.map(f => accountIn(p.dir, f)).filter(Boolean))], w = await cloudflare(p), named = id => w.accounts?.find(a => a.id === id)?.name;
        if (ids.length) { r.account = { text: ids.map(id => named(id) ? `${named(id)} (${id})` : id).join(', '), from: `account_id in ${files.join(', ')}${ids.some(named) ? ', with the name from this computer' : ''}`, at: now }; r.url = ids.length === 1 ? `https://dash.cloudflare.com/${ids[0]}` : ''; }
        else if (w.accounts?.length === 1) { const [a] = w.accounts; r.account = { text: `${a.name} (${a.id})`, from: 'Signed in on this computer. That does not show it is deployed there', at: w.at }; r.url = `https://dash.cloudflare.com/${a.id}`; }
        else { r.account = { text: 'Not known', from: w.why || (w.in ? `This computer is signed in to ${w.accounts.length} accounts, and ${files.join(', ')} does not say which` : 'This computer is not signed in to Cloudflare'), at: w.at }; r.accounts = w.accounts || []; }
        return r;
      }));
      for (const x of typed) { // written down by the person or an agent
        const fact = text => text ? { text, from: x.by === 'You' ? 'You wrote it down' : `${madeBy(x.by)} wrote it down`, at: x.at } : null, n = x.service.toLowerCase();
        const is = y => y.service.toLowerCase(); let r = rows.find(y => is(y) === n) || rows.find(y => y.found.length && is(y).startsWith(n) && /^\W/.test(is(y).slice(n.length))); // "Fly" is Fly.io, but "Vercel Postgres" is not Vercel
        if (!r) rows.push(r = { service: x.service, found: [], purpose: null, account: null, accounts: [], plan: null, url: '' });
        r.typed = x.id; r.purpose = fact(x.purpose) || r.purpose; r.plan = fact(x.plan) || r.plan; r.url = x.url || r.url;
        if (x.account && !r.account?.from.startsWith('account_id')) { r.account = fact(x.account); r.accounts = []; } // the repo's own config is stronger evidence
      }
      return { at: now, rows: rows.map(r => ({ ...r, account: r.account || unknown, plan: r.plan || unknown, purpose: r.purpose || unknown })) };
    },
  };
}

/** Checks what the person or an agent wants written down. Throws in words they can act on. */
export function serviceEntry(a) {
  const take = (k, n) => typeof a[k] === 'string' ? a[k].replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '';
  const e = { service: take('service', 80), account: take('account', 120), plan: take('plan', 80), purpose: take('purpose', 200), url: take('url', 600) };
  if (!e.service) throw new Error('Say which service.');
  for (const [k, v] of Object.entries(e)) if (looksSecret(v)) throw new Error(`The ${k} looks like a key, token or password. Write only the name of the account, never a secret.`);
  if (e.url && !(publicUrl(e.url) && plainLink(e.url))) throw new Error('The link must be a plain https address of the service\'s own page, with nothing secret in it.');
  return e;
}
