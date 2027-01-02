// What is really running for a product: its builds on GitHub, and whether its addresses answer. Looks only while someone asks, and needs no hosting key.
// The product says what to look at in product/product.yaml: live, stays_off and builds. What cannot be checked is "unknown", never "off".
import { execFile } from 'node:child_process';
import dns from 'node:dns';
import https from 'node:https';
import { BlockList, isIPv4 } from 'node:net';
import { json } from 'node:stream/consumers';

const FRESH = 60_000, SLOW = 8000;
/** Only a public web address may be asked, since a repo can write anything here. */
export function publicUrl(u) { try { const x = new URL(u), h = x.hostname; return x.protocol === 'https:' && !x.username && !x.port && !x.search && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(h) && !/\.(local|localhost|internal|lan|home|arpa|test)$/i.test(h) ? x.href : ''; } catch { return ''; } }
const INSIDE = new BlockList(); for (const x of ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24', '192.168.0.0/16', '198.18.0.0/15', '224.0.0.0/3']) { const [a, n] = x.split('/'); INSIDE.addSubnet(a, +n); } // privacy-allow: the standard private ranges
/** An address on the open internet, not this computer, its network or a cloud's own. */
export function isPublic(a) {
  if (isIPv4(a)) return !INSIDE.check(a);
  const h = new URL(`http://[${a.split('%')[0]}]`).hostname, v4 = /^\[(?:::ffff|64:ff9b:):([0-9a-f]+):([0-9a-f]+)\]$/.exec(h); // an IPv4 address written as IPv6
  return v4 ? isPublic(v4.slice(1).flatMap(x => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]).join('.')) : /^\[[23][0-9a-f]{3}:/.test(h) && !/^\[(?:2002|2001:1?[0-9a-f]{0,2}):/.test(h);
}
/** Checked on the very address that is connected to, so a name cannot change its answer in between. */
const lookup = (name, o, done) => dns.lookup(name, { ...o, all: true }, (e, L = []) => { const [a] = L = L.filter(x => isPublic(x.address)); if (e || !a) done(e || Object.assign(new Error('Private address'), { code: 'PRIVATE' })); else if (o.all) done(null, L); else done(null, a.address, a.family); });
/** The part of fetch used here, for public addresses only. fetch itself cannot be told which addresses to refuse. */
export const visit = (url, { signal, headers }) => new Promise((ok, no) => https.get(url, { signal, headers: { 'user-agent': 'node', ...headers }, lookup, agent: false }, r => { r.on('error', () => {}); ok({ status: r.statusCode, ok: r.statusCode >= 200 && r.statusCode < 300, headers: { get: k => r.headers[k] ?? null }, json: () => json(r), body: { cancel: () => r.destroy() } }); }).on('error', e => no(signal.aborted ? signal.reason : e)));
const QUERY = `query($o:String!,$r:String!,$n:String!){repository(owner:$o,name:$r){defaultBranchRef{name target{oid ... on Commit{history(first:60){nodes{oid messageHeadline parents(first:1){nodes{oid}} checkSuites(first:20){nodes{checkRuns(first:3,filterBy:{checkName:$n}){nodes{status conclusion startedAt completedAt detailsUrl}}}}}}}}}}}`;
const RESULT = { SUCCESS: 'Passed', FAILURE: 'Failed', TIMED_OUT: 'Failed', STARTUP_FAILURE: 'Failed', CANCELLED: 'Cancelled', SKIPPED: 'Skipped', NEUTRAL: 'Skipped', ACTION_REQUIRED: 'Needs you' };
export const resultOf = k => (k.status || 'COMPLETED').toUpperCase() !== 'COMPLETED' ? 'Building' : RESULT[(k.conclusion || '').toUpperCase()] || 'Unknown';

/** The newest build of the main version itself. Builds of branches that were merged in do not count. */
export function newest(ref) {
  const by = new Map(ref.target.history.nodes.map(c => [c.oid, c])); let c = by.get(ref.target.oid), after = 0;
  for (; c; c = by.get(c.parents.nodes[0]?.oid), after++) {
    const k = c.checkSuites.nodes.flatMap(s => s.checkRuns.nodes).sort((a, b) => (Date.parse(b.startedAt) || Infinity) - (Date.parse(a.startedAt) || Infinity) || 0)[0]; // one that waits to start is the newest
    if (k) return { state: resultOf(k), branch: ref.name, commit: c.oid.slice(0, 7), text: c.messageHeadline, at: Date.parse(k.completedAt || k.startedAt) || 0, after, url: /^https:\/\//.test(k.detailsUrl) ? k.detailsUrl : '' };
  }
  return { state: 'Unknown', branch: ref.name, why: `No build in the last ${after} changes to ${ref.name}` };
}
const gh = (repo, name) => new Promise((ok, no) => { const [o, r] = repo.split('/'); execFile('gh', ['api', 'graphql', '-f', `query=${QUERY}`, '-f', `o=${o}`, '-f', `r=${r}`, '-f', `n=${name}`], { timeout: 15_000, maxBuffer: 8e6 }, (e, out) => { try { if (e) throw e; const ref = JSON.parse(out).data.repository.defaultBranchRef; ok(newest(ref)); } catch { no(new Error('GitHub did not answer')); } }); });

/** Ask an address once. A redirect is not followed, so it says where people are sent. */
export async function answers(url, off, get = visit) {
  const it = { url, off };
  try {
    const r = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(SLOW), headers: { accept: 'application/json, text/html' } }), to = r.headers.get('location'); let commit = '', sha = '';
    if (r.ok) { const len = +r.headers.get('content-length') || 0; if (len < 20_000 && /json/.test(r.headers.get('content-type') || '')) { const j = await r.json().catch(() => null), v = String(j?.commit || j?.version || j?.sha || ''); if (/^[0-9a-f]{7,64}$/i.test(v)) { sha = v.toLowerCase(); commit = v.slice(0, 7); } } else await r.body?.cancel(); } else await r.body?.cancel();
    const there = r.status !== 404 && r.status !== 410;
    return { ...it, commit, sha, state: r.status >= 500 ? 'Broken' : !there ? 'Nothing there' : r.status >= 400 ? 'Refuses' : r.status >= 300 ? 'Redirects' : 'Answers', why: r.status >= 300 && r.status < 400 && to ? `Sends you to ${URL.canParse(to, url) ? new URL(to, url).hostname : 'another page'}` : `Code ${r.status}`, bad: off ? there : r.status >= 400, good: !off && r.ok };
  } catch (e) { const code = e.cause?.code || e.name === 'Error' && e.code || e.name; return { ...it, state: 'Unknown', why: { ENOTFOUND: 'This name was not found. It may not be set up yet', EAI_AGAIN: 'The name could not be looked up', TimeoutError: 'No answer in 8 seconds', PRIVATE: 'This name leads to a private address, so it was not asked' }[code] || 'It could not be reached' }; }
}
export function makeLive({ build = gh, get = visit } = {}) {
  const kept = new Map(); // by product: the last look, or the one under way
  return {
    /** null when the product does not say what to look at. */
    async look(p) {
      const L = p?.live; if (!L || !L.on.length && !L.off.length && !(L.builds && p.repo)) return null; const key = JSON.stringify([p.repo, L]), k = kept.get(p.id);
      if (k && k.key === key && Date.now() - k.at < FRESH) return k.job;
      const job = (async () => { const [b, ...sites] = await Promise.all([L.builds && p.repo ? build(p.repo, L.builds).catch(e => ({ state: 'Unknown', why: e.message })) : null, ...L.on.map(u => answers(u, false, get)), ...L.off.map(u => answers(u, true, get))]); return { at: Date.now(), build: b, sites, branches: p.prs.filter(x => x.build).map(x => ({ n: x.n, title: x.title, ...x.build })) }; })();
      kept.set(p.id, { key, at: Date.now(), job }); return job;
    },
  };
}
