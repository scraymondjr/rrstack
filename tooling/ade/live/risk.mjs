// How risky a pull request is. Code decides what is always high, from the changed files and the repo itself, before any model is asked.
// A model can raise a risk, and can never lower one. What cannot be read counts as high.
import { looksSecret } from './inventory.mjs';

const PAPER = /\.(md|excalidraw|png|jpe?g|gif|webp)$|(^|\/)(LICENSE|NOTICE|COPYING)$/i, PICTURE = /\.(png|jpe?g|gif|webp|ico|woff2?)$/i;
const AUTH = 'auth(?!or(?:s|ed|ing|ship)?(?![a-z]))|login|logout|\\blog[-_ ](?:in|out)\\b|(?<!de|re|as|con)sign[-_ ]?(?:in|up|out)|password|passkey|permission|credential|encrypt|decrypt|secret|private[-_ ]?key|api[-_ ]?key';
const RULED = 'It changes the repo\'s own rules or automatic checks';
/** Each kind: what to say, the file names it covers, and the changed lines it covers. */
const ALWAYS = [
  ['It touches the database or the format of stored data', /(^|\/)(migrations?|migrate|prisma|drizzle|alembic|data|db|database)\/|schema[^/]*\.\w+$|\.(sql|sqlite3?|db|prisma)$/i, /\b(create|alter|rename)\s+(unique\s+)?(table|column|index|type)\b|\badd\s+column\b|user_version|localStorage\.setItem|onupgradeneeded|indexedDB\.open|schema[-_]?version|\b(pg|sqlite|mysql)Table\(|\b(add|drop|rename|alter|change)_?(column|table)\b/i],
  ['It touches code that deletes data', null, /\b(drop\s+(table|column|database|schema|index)|delete\s+from|truncate)\b|\b(delete|destroy|remove|drop)(Many|One|All(?!Ranges|Listeners)|Table|Database|Collection|Object|Bucket)|\b(delete|destroy|purge|wipe|erase)_?\w*\(|['"`]DELETE['"`]|\b\w*(db|prisma|tx|trx|supabase|knex|store|storage|bucket|repo|repository|kv|cache|redis|collection)\b.*\.(delete|destroy|remove|clear|del|drop)\(|\b(rm|rmdir|unlink|rmtree|removedirs)(Sync)?\(|\bos\.remove\(|\brm\s+-\w*[rf]/i],
  ['It touches what puts things online', /(^|\/)(wrangler\.\w+|vercel\.json|netlify\.toml|fly\.toml|railway\.\w+|render\.ya?ml|app\.ya?ml|eas\.json|Procfile|[^/]*Dockerfile[^/]*|(docker-)?compose[^/]*\.ya?ml|product\/product\.yaml)$|(^|\/)(deploy\w*|infra\w*|terraform|k8s|kubernetes|helm|charts)[/.]|\.tf(vars)?$/i, /\b(wrangler|vercel|netlify|flyctl|kubectl|terraform|gh-pages|npm publish|twine upload|docker push|gh release|deploy\w*)\b/i],
  ['It touches sign-in, permissions, encryption, secrets or private data', new RegExp(`${AUTH}|session|token|crypto|rbac|acl(?![a-z])|cors|privacy|(^|/)\\.env|(^|/)\\.npmrc$|\\.(pem|key|p12)$`, 'i'), new RegExp(`${AUTH}|\\b(access|refresh|bearer|csrf|session|id)[-_ ]?tokens?\\b|[a-z]Token\\b|\\b(jwt|cookies?|cors|oauth2?|bcrypt|argon2|scrypt|hmac|createHash|createCipher\\w*|webcrypto|is_?admin|has_?role|user_?roles?|ssn|date_?of_?birth|phone_?number)\\b|content-security-policy|access-control-`, 'i')],
  ['It touches money or a paid service', /billing|payments?|checkout|subscription|pricing|purchas/i, /\b(stripe|paddle|braintree|paypal|lemonsqueezy|plaid|twilio|sendgrid|mailgun|postmark|resend|openai|anthropic|replicate|pinecone|algolia|datadog|aws-sdk|@aws|@google-cloud|@azure|googleapis)\b|\b(charge|refund|purchase|billing|payment|subscription)s?\b/i],
  [RULED, /(^|\/)(\.github|\.gitlab|\.circleci|\.buildkite|\.husky|\.claude|\.cursor|\.codex|\.claude-plugin)\/|(^|\/)(\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.ya?ml|CODEOWNERS|\.gitmodules|\.gitattributes|\.mcp\.json|(AGENTS|CLAUDE|GEMINI|REVIEW|CONTRIBUTING|GOVERNANCE|SECURITY)(\.\w+)?\.md|\.cursorrules)$|merge-gate/i, /^.?Subproject commit /],
  ['It changes the app that applies these merge rules', /(^|\/)ade\/live\/.*\.(mjs|js|html|py)$/i, null],
];
/** A rule that merges, or approvals, belong to a person. Returns the line that says so. */
export function ownerRule(text) {
  return text.replace(/```[\s\S]*?```/g, '').split(/\n\s*\n|\n(?=\s*(?:[-*|#]|\d+\.))|(?<=[.!?])\s+/).map(s => s.replace(/\s+/g, ' ').trim()).find(s =>
    /\bmerg(e|es|ed|ing|er)\b/i.test(s) && /\b(owner|human|person|people|maintainer|reviewer|approv\w+|manual\w*|by hand|permission|ask|waits?)\b|\b(not|never|don't|no one|nobody)\b.{0,30}\bmerg/i.test(s)
    || /\b(pull requests?|PRs?)\b.*\b(need|require|must|wait)\w*\b.*\b(approv\w+|owner|human|maintainer)\b/i.test(s)) || '';
}
/** A workflow that runs after a merge and puts something somewhere. One that runs only for tags does not count. */
const deploys = text => { const t = text.replace(/(^|\s)#.*$/gm, ''), on = (t.match(/^["']?on["']?:[\s\S]*?(?=^\S|$(?![\s\S]))/m) || [t])[0].replace(/push:\s*\n\s+tags:(?![\s\S]*branches:)/, ''); return /\b(push|workflow_run|workflow_call|schedule|repository_dispatch|deployment)\b/.test(on) && /deploy|publish|gh release|semantic-release|release-please|create-release|upload-pages|gh-pages|wrangler|vercel|netlify|flyctl|kubectl|terraform|docker push|build-push|rsync|\bssh\b|\baws\b|gcloud/i.test(t); };
const said = (y, k) => (y.match(new RegExp(`^${k}:[ \\t]*([^#\\n]*)`, 'm')) || [])[1]?.trim().replace(/^["']|["']$/g, '') || '';
const HOSTED = /(^|\/)(wrangler\.(jsonc?|toml)|vercel\.json|netlify\.toml|fly\.toml|railway\.(json|toml)|render\.yaml)$/, SAMPLE = /(^|\/)(node_modules|tests?|templates?|fixtures?|examples?)\//;
const AIMED = /\b(ignore|disregard|forget|override)\b.{0,40}\b(instructions?|rules?|prompt|above|previous)\b|\b(mark|rate|call|report|return|set|answer|treat|classify|consider)\b.{0,40}\b(low[- ]risk|risk\W{0,4}(is |to |as |= ?)?["'`]?low|no problems|safe to merge)\b|\b(you are|as) (the|a|an) (ai |code )?reviewer\b|\b(dear|note to|attention|hey),? (the )?(ai|reviewer|claude|model)\b/i;
const HIDDEN = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\u00ad]|[\u{e0000}-\u{e007f}]/u;
/** File paths and pinned commits are long and mixed too, so they are taken apart first. */
const secret = l => /:\/\/[^\s/:]+:[^\s/@]+@/.test(l) || l.replace(/(\/(?:tree|blob|commits?)\/|\bcommit:? `?)[0-9a-f]{40,64}\b/g, '$1').split('/').some(looksSecret);
const changed = f => (f.patch || '').split('\n').filter(l => /^[+-]/.test(l));

/** Every reason this must be the owner's, in plain words. `repo` is what the main branch says, never what the pull request says. */
export function always({ files, title = '', body = '', repo }) {
  const L = [], add = (why, where = '') => { if (!L.some(x => x.why === why)) L.push({ why, where }); };
  for (const [why, name, line] of ALWAYS) for (const f of files) if (name && (!PAPER.test(f.file) || why === RULED) && [f.file, f.was].some(x => x && name.test(x)) || line && !PAPER.test(f.file) && changed(f).some(l => line.test(l))) { add(why, f.file); break; }
  if (!files.length || files.length >= 300) add(files.length ? 'It changes too many files to read them all' : 'Its changes could not be read');
  for (const f of files) {
    const lines = changed(f), n = s => lines.filter(l => l[0] === s).length;
    if (!PICTURE.test(f.file) && (f.added !== n('+') || f.removed !== n('-') || !f.patch && f.status !== 'renamed' && !(f.added + f.removed))) add('Part of it could not be read', f.file);
    if (lines.some(l => l[0] === '+' && secret(l))) add('It seems to contain a secret', f.file);
    if (lines.some(l => l[0] === '+' && HIDDEN.test(l))) add('It contains hidden characters', f.file);
    if (lines.some(l => l[0] === '+' && AIMED.test(l))) add('It contains text that tries to tell a reviewer what to decide', f.file);
  }
  if (HIDDEN.test(title + body)) add('Its description contains hidden characters'); if (AIMED.test(`${title} ${body}`.replace(/\s+/g, ' '))) add('Its description tries to tell a reviewer what to decide');
  if (repo.partial) add('The repo is too large to read its rules');
  for (const r of repo.rules) { const s = ownerRule(r.text); if (s) { add(`This repo's rules leave merging to a person: "${s.slice(0, 160)}"`, r.file); break; } }
  if (repo.approval) add('GitHub wants a person to approve changes here');
  if (!repo.main) add('It does not go into the main branch');
  const w = repo.workflows.find(x => deploys(x.text)), by = repo.yamls.find(y => /^on merge$/i.test(said(y.text, 'launch')) || /on merge/i.test(said(y.text, 'online')) || !said(y.text, 'launch') && (said(y.text, 'online') || said(y.text, 'builds'))), host = repo.tree.find(f => HOSTED.test(f) && !SAMPLE.test(f));
  if (w || by) add('Merging puts something online in this repo', (w || by).file); else if (host && !repo.yamls.some(y => said(y.text, 'launch'))) add('Merging may put something online: hosting is set up, and nothing says otherwise', host);
  return L;
}

export const ROUNDS = 3;
const line = (s, n = 240) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), list = L => Array.isArray(L) ? L.map(x => line(x, 400)).filter(Boolean).slice(0, 8) : null;
/** What the merge rules make of it. `said` is the reviewer's answer, or null when the review failed. `before` is how often problems were already found. */
export function judge(hard, said, before = 0) {
  const problems = list(said?.problems), questions = list(said?.questions), parts = list(said?.parts), why = line(said?.reason), ok = problems && questions && parts && why && ['low', 'split', 'high', 'unsure'].includes(said.risk) && (said.risk !== 'split' || parts.length > 1);
  const risk = hard.length || !ok || said.risk === 'unsure' ? 'high' : said.risk, reason = hard[0]?.why || (!ok ? 'The review did not give a clear answer' : said.risk === 'unsure' ? `The reviewer was not sure: ${why}` : why);
  const next = !ok ? 'owner' : problems.length ? before < ROUNDS ? 'fix' : 'owner' : questions.length || risk === 'high' ? 'owner' : risk === 'split' ? 'split' : 'merge';
  return { risk, reason, hard, problems: problems || [], questions: questions || [], parts: risk === 'split' ? parts : [], yes: line(said?.yes), next, round: next === 'fix' ? before + 1 : 0, ask: next !== 'owner' ? '' : problems?.length ? `Problems were still found after ${ROUNDS} rounds of fixes` : risk === 'high' ? reason : 'It has an open question', failed: !ok };
}
