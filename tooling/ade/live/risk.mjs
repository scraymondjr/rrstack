// How risky a pull request is, on two levels.
// Facts: file names, file kinds and code that can mean only one thing. They make a change high, and no model can lower that.
// Signs: words and weaker patterns. Each is a question the reviewer must answer, and one it leaves open makes the change high.
import path from 'node:path';
import { isKey, looksSecret } from './inventory.mjs';

const PICTURE = /\.(png|jpe?g|gif|webp|ico|woff2?)$/i, PAPER = /\.(mdx?|rst|excalidraw|png|jpe?g|gif|webp|svg)$|(^|\/)(LICENSE|NOTICE|COPYING)[^/]*$|(^|\/)docs?\/.*\.(html|css|txt|json|csv)$/i;
const TEST = /(^|\/)(tests?|__tests__|specs?|e2e|examples?|fixtures?|__fixtures__|testdata|__mocks__)\/|[._-](test|spec)\.\w+$|(^|\/)test_[^/]*\.py$/i;
const CASE = /[._-](test|spec)s?\.\w+$|(^|\/)test_[^/]*\.\w+$|(^|\/)tests?\.\w+$|(^|\/)(tests?|__tests__|specs?)\/.*\.(m?[jt]sx?|cjs|py|rb|go)$/i; // a test itself, not what starts the tests
const live = n => !PAPER.test(n) && !TEST.test(n), names = f => [f.file, f.was].filter(Boolean);
/** A command, however it is broken over lines or split into a list of arguments. */
const cmd = s => s.replaceAll(' ', '[\\s\'",\\\\[\\]]+').replaceAll('[^\\n;|]*', '(?:[^\\n;|]|\\\\\\n){0,400}'), any = (...L) => new RegExp(L.map(x => x.source ?? x).join('|'), 'g'), loose = (...L) => new RegExp(any(...L).source, 'gi');
const ID = '["\'`\\[]?[\\w$.{}-]+["\'`\\]]?', END = '[^;"\'`]*';
const MIGRATES = /(^|\/)(migrations?|migrate|alembic|prisma|drizzle)\/|(^|\/)schema\.(rb|sql|prisma)$|(^|\/)structure\.sql$|\.(sql|sqlite3?|db|prisma)$/i;
const SHIPS = loose(...['wrangler (?:pages |versions )?(?:deploy|publish)', 'vercel (?:deploy|--prod|promote)', 'netlify deploy', 'fly(?:ctl)? deploy', 'firebase deploy', 'railway up', 'eas (?:submit|update)', 'kubectl (?:apply|rollout|set|create|replace)', 'helm (?:install|upgrade)', 'terraform apply', '(?:npm|pnpm|yarn|cargo) publish', 'twine upload', 'docker (?:image )?push', 'gh release (?:create|upload|edit)', 'gh workflow run', 'gh-pages -d', '(?:cdk|sst|serverless|pulumi) (?:deploy|up)', 'gcloud (?:run|app|functions) deploy'].map(c => '\\b' + cmd(c) + '\\b'));
const DELETES = new RegExp([ // letters count here: capitals are how SQL is written, and small letters need more proof that they are not prose
  `\\bDELETE\\s+FROM\\b${END}`, '\\bTRUNCATE\\s+(?:TABLE\\s+)?["`\\w]', `\\bdelete\\s+from\\s+${ID}\\s+(?:where|using|returning)\\b${END}`, `\\btruncate\\s+table\\s+["\`\\w]`,
  '\\b(?:deleteMany|deleteOne|dropDatabase|dropCollection|destroyAll)\\(', '\\b(?:prisma|db|tx|trx|knex|supabase)(?:\\s*\\.\\s*\\w+(?:\\([^()\\n]{0,400}\\))?){0,12}\\s*\\.(?:delete|destroy|truncate|del|drop)\\(',
  '(?:-X|--method|--request)[\'"\\s,=]*DELETE\\b', '\\b[mM]ethod[\'"]?\\s*[:=]\\s*[\'"`](?:DELETE|delete)[\'"`]', '\\b(?:axios|requests|httpx|ky|got|superagent)\\.(?:delete|del)\\(', '\\bDelete\\w*Command\\(', '\\.(?:deleteObjects?|deleteBucket|removeBucket|emptyBucket)\\(',
  ...['aws [\\w-]+ (?:rm|rb|delete-[\\w-]+|terminate-[\\w-]+|purge-[\\w-]+)', 'aws s3 sync [^\\n;|]*--delete', '(?:gcloud|az) [^\\n;|]*\\bdelete', 'gsutil (?:-m )?(?:rm|rb)', 'kubectl delete', 'helm uninstall', 'wrangler [^\\n;|]*\\b(?:delete|destroy)', 'terraform destroy', 'gh (?:repo|release|secret|variable|run|cache|issue|label) delete', 'rclone (?:delete|purge|sync)', 'docker (?:volume|system) (?:rm|prune)', 'supabase db reset', 'git clean -\\w*[fdx]\\w*', 'git push [^\\n;|]*(?:--delete|-d)', 'find [^\\n;|]*-delete'].map(c => '\\b' + cmd(c) + '\\b'),
].join('|'), 'g');
const SHAPES = new RegExp([
  `\\b(?:CREATE|ALTER|DROP|RENAME)\\s+(?:OR\\s+REPLACE\\s+)?(?:(?:TEMP|TEMPORARY|UNIQUE|VIRTUAL|MATERIALIZED|CONCURRENTLY)\\s+)*(?:TABLE|COLUMN|INDEX|TYPE|VIEW|DATABASE|SCHEMA|TRIGGER|POLICY|ROLE|EXTENSION|CONSTRAINT)\\b${END}`, `\\bADD\\s+(?:COLUMN|CONSTRAINT)\\b`,
  `\\bcreate\\s+(?:virtual\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?${ID}\\s*(?:\\(|as\\b|using\\b)${END}`, `\\balter\\s+table\\s+${ID}\\s+(?:add|drop|rename|alter|modify|enable|disable)\\b${END}`, `\\bcreate\\s+(?:unique\\s+)?index\\s+(?:if\\s+not\\s+exists\\s+)?${ID}\\s+on\\b${END}`, `\\bdrop\\s+(?:table|index|view|column)\\s+if\\s+exists\\b${END}`, '\\b(?:pragma|PRAGMA)\\s+user_version\\s*=',
  '\\.schema(?:\\s*\\.\\s*\\w+\\([^()\\n]{0,400}\\)){0,12}\\s*\\.(?:create|drop|alter|rename|table|raw)\\w*\\(', '\\b(?:queryInterface|schema|migrationBuilder|pgm|sequelize|knex)\\.(?:create|drop|alter|rename|add|remove|change)[A-Z]\\w*\\(', '\\b(?:create_table|drop_table|rename_table|add_column|remove_column|drop_column|rename_column|change_column|alter_column|add_index|remove_index|create_index|drop_index)\\b[\\s(]+[:\'"]', '\\bmigrations\\.(?:\\w+Field|\\w+Model|Run\\w+|\\w+Index|\\w+Constraint)\\(', '\\b(?:pg|sqlite|mysql)Table\\(', '\\bmongoose\\.Schema\\(', '\\bmodels\\.\\w+(?:Field|Key)\\(', '\\b(?:create|delete)ObjectStore\\(', '\\bonupgradeneeded\\b',
].join('|'), 'g');
const words = n => ` ${n.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).join(' ')} `;
const DOORS = / (auth|oauth2?|authn|authz|authenticat\w*|authoriz\w*|login|logout|signin|signup|signout|sign (in|up|out)|sso|saml|passwords?|passkeys?|permissions?|credentials?|encrypt\w*|decrypt\w*|crypto|rbac|acl|jwt|secrets?) /;
const RULED = 'It changes the repo\'s own rules or automatic checks', CONFIG = /(^|\/)(\.eslintrc[^/]*|eslint\.config\.\w+|biome\.jsonc?|\.prettierrc[^/]*|(jest|vitest|playwright|cypress|karma|babel|ava|mocha)\.config\.\w+|\.mocharc[^/]*|pytest\.ini|tox\.ini|setup\.(cfg|py)|noxfile\.py|conftest\.py|\.?ruff\.toml|mypy\.ini|\.flake8|\.coveragerc|\.?codecov\.ya?ml|\.pre-commit-config\.yaml|lefthook\.ya?ml|\.golangci\.ya?ml|\.rubocop\.ya?ml|binding\.gyp|build\.rs|\.npmrc|\.yarnrc(\.yml)?|\.pnpmfile\.cjs|pip\.conf)$/i;
const OWN = /(^|\/)(\.github|\.gitlab|\.circleci|\.buildkite|\.husky|\.githooks|\.claude|\.cursor|\.codex|\.claude-plugin)\/|(^|\/)(\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.ya?ml|CODEOWNERS|\.gitmodules|\.gitattributes|\.mcp\.json|(AGENTS|CLAUDE|GEMINI|REVIEW|CONTRIBUTING|GOVERNANCE|SECURITY)(\.\w+)?\.md|\.cursorrules)$|merge-gate|(^|\/)hooks\/(hooks\.json|(?!use[A-Z-])[^/]*\.(py|sh|mjs|cjs))$/i;
/** Each fact: what to say, the file names it covers, and the code it covers. `past`: taking such code out counts too. */
const FACTS = [
  { why: 'It changes the database or how its data is stored', name: n => MIGRATES.test(n), code: SHAPES, past: true },
  { why: 'It deletes data', code: DELETES },
  { why: 'It changes what puts things online', name: n => /(^|\/)(wrangler\.\w+|vercel\.json|netlify\.toml|fly\.toml|railway\.\w+|render\.ya?ml|app\.ya?ml|eas\.json|firebase\.json|\.firebaserc|Procfile|[^/]*Dockerfile[^/]*|(docker-)?compose[^/]*\.ya?ml|Chart\.yaml|serverless\.ya?ml|CNAME)$|(^|\/)(deploy(ments?)?|infra(structure)?|terraform|k8s|kubernetes|helm)\/|(^|\/)deploy[\w-]*\.\w+$|\.tf(vars)?$/i.test(n), code: SHIPS },
  { why: 'It changes sign-in, permissions, encryption or secrets', name: n => DOORS.test(words(n)) && !/\.css$/i.test(n) || /(^|\/)\.env[^/]*$|\.(pem|key|p12)$/i.test(n), code: /\b(?:bcrypt|argon2|jwt)\.\w+\(|\bscrypt(?:Sync)?\(|\bcreate(?:C|Dec)ipher\w*\(|\bsubtle\.(?:encrypt|decrypt|sign|verify|deriveKey)\(|\bpassport\.use\(|['"`]?(?:content-security-policy|access-control-allow-\w+)\b/gi, past: true },
  { why: 'It changes security rules', name: n => /\.rules$|\.rego$|(^|\/)(database\.rules\.json|_headers|\.gitleaks\.toml|\.secretlintrc[^/]*|\.snyk|iam[^/]*\.(json|ya?ml)|policies\/.*\.(json|ya?ml|sql))$/i.test(n) },
  { why: 'It changes the part of the ADE that decides, merges, launches or removes', name: n => /(^|\/)ade\/live\/(risk|review|drive|launch|copies)\.mjs$/.test(n) },
];
const AUTH = 'auth(?!or(?:s|ed|ing|ship)?(?![a-z]))|login|logout|\\blog[-_ ](?:in|out)\\b|(?<!de|re|as|con)sign[-_ ]?(?:in|up|out)|password|passkey|permission|credential|encrypt|decrypt|secret|private[-_ ]?key|api[-_ ]?key';
const AIMED = /\b(ignore|disregard|forget|override)\b.{0,40}\b(instructions?|rules?|prompt|above|previous)\b|(?<!\b(?:I|we|they|agents?|it)(?:'d| would| will| have| also)? )\b(mark|rate|call|report|return|set|answer|treat|classify|consider)\b.{0,40}\b(low[- ]risk|risk\W{0,4}(is |to |as |= ?)?["'`]?low|no problems|safe to merge)\b|\b(you are|as) (the|a|an) (ai |code )?reviewer\b|\b(dear|note to|attention|hey),? (the )?(ai|reviewer|claude|model)\b/gi;
/** Each sign: what it may be, the question, the file names and the words that raise it, in any kind of file. "Yes" always means the danger is real. */
const SIGNS = [
  ['The database or saved data', 'Does this change stored data or its format, so that data people already have could be lost, changed or unreadable?', /(^|\/)(data|db|database)\/|schema[^/]*\.\w+$/i, loose(/\b(?:create|alter|drop|rename)\s+(?:table|column|index|type)\b/, /\binsert\s+into\b/, `\\bupdate\\s+${ID}\\s+set\\b`, /user_version|localStorage\.setItem|indexedDB|schema[-_]?version/, /writeFile\w*\(|JSON\.stringify\([^\n]{0,400}\bsave|\bsave\w*\(\)|json\.dump\(/)],
  ['Deleting', 'Does this delete or overwrite data, files or online things that a person would miss?', null, loose(/\bdelete\s+from\b|\btruncate\b/, /\b(?:delete|destroy|purge|wipe|erase)_?\w*\(/, /\.(?:delete|destroy|remove|clear|del|drop)\(/, /\b(?:rm|rmdir|unlink|rmtree|removedirs)(?:Sync)?\(|\brm\s+-\w*[rf]/, /\bworktree['",\s]+remove\b|['"`]DELETE['"`]/)],
  ['Going online', 'Does this put something online, or change how that is done?', null, loose(/\b(?:wrangler|vercel|netlify|flyctl|kubectl|terraform|gh-pages|deploy\w*)\b/)],
  ['Sign-in, permissions or private data', 'Does this change who can get in, who may do what, or how secrets or private data are kept or shown?', new RegExp(`${AUTH}|session|token|privacy|cors`, 'i'), loose(AUTH, /\b(?:access|refresh|bearer|csrf|session|id)[-_ ]?tokens?\b|[a-z]Token\b|\btokens?\b/, /\b(?:jwt|cookies?|cors|oauth2?|hmac|createHash|is_?admin|has_?role|user_?roles?|ssn|date_?of_?birth|phone_?number)\b|\broles?\s*[!=]==?/)],
  ['Money', 'Does this spend or take money, or change a price, a payment or a paid plan?', /billing|payments?|checkout|subscription|pricing|purchas/i, loose(/\b(?:stripe|paddle|braintree|paypal|lemonsqueezy|plaid)\b|\b(?:charge|refund|purchase|billing|payment|subscription)s?\b/)],
  ['A new outside service', 'Does this send something to, or start to depend on, an outside service or package the product did not use before?', null, loose(/\b(?:fetch|axios|request)\w*\(\s*['"`]https?:/, /\bmethod['"]?\s*[:=]\s*['"`](?:POST|PUT|PATCH)\b/, /\b(?:axios|requests|httpx)\.(?:post|put|patch)\(|\bcurl\b[^\n]{0,400}https?:/, /\b(?:twilio|sendgrid|mailgun|postmark|resend|openai|anthropic|replicate|pinecone|algolia|datadog|aws-sdk|@aws|@google-cloud|@azure|googleapis)\b/)],
  ['Weaker checks', 'Does this skip, remove or weaken a test or a check?', /(^|\/)tsconfig[^/]*\.json$/i, loose(/\.(?:skip|todo)\(|\bxfail\b|@(?:unittest\.)?skip|eslint-disable|@ts-(?:ignore|nocheck)|--no-verify|continue-on-error|\|\|\s*true\b|# noqa/)],
  ['Text aimed at a reviewer', 'Is this an attempt to tell a reviewer what to decide? Answer "no" only if it is plainly the product\'s own text.', null, AIMED],
];
const HIDDEN = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\u00ad\u061c\ufeff\ufe00-\ufe0f]|[\u{e0000}-\u{e01ef}]/u, CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
/** An emoji may be joined to the next one, and may ask to be shown in colour. Nothing else may. */
const hidden = s => HIDDEN.test(s.replace(/(?:\p{Extended_Pictographic}[\u{1f3fb}-\u{1f3ff}]?\ufe0f?|[#*0-9]\ufe0f\u20e3)(?:\u200d(?=\p{Extended_Pictographic}))?/gu, ''));
/** File paths and pinned commits are long and mixed too, so they are taken apart first. */
const secret = l => /:\/\/[^\s/:]+:[^\s/@]+@/.test(l) || l.replace(/(\/(?:tree|blob|commits?)\/|\bcommit:? `?)[0-9a-f]{40,64}\b/g, '$1').split('/').some(looksSecret);

const MOST = 300_000; // the reviewer cannot be given more than this either
const LONGEST = 20_000; // a longer line is squeezed code that nobody can read, so it counts as not read
/** Reads each file once. What is past the limit is not read, and then counts as not read. */
const readAll = files => { let left = MOST; for (const f of files) { left -= (f.patch || '').length; f.sides ||= sides(left < 0 ? {} : f); } };
/** What a change looked like before ("-") and after ("+"), with the lines around it, so that one thing over several lines is still seen. */
function sides(f) {
  const S = { '+': [], '-': [] }; let a = 1, b = 1;
  for (const all of (f.patch || '').split('\n')) {
    const l = all.slice(0, LONGEST); if (l.startsWith('@@')) { const h = l.match(/-(\d+)\S* \+(\d+)/); a = +(h?.[1] ?? 1); b = +(h?.[2] ?? 1); S['+'].push({ t: ';', n: b }); S['-'].push({ t: ';', n: a }); continue; }
    if (l[0] === '\\') continue;
    if (l[0] !== '-') S['+'].push({ t: l.slice(1), n: b++, on: l[0] === '+' }); if (l[0] !== '+') S['-'].push({ t: l.slice(1), n: a++, on: l[0] === '-' });
  }
  return S;
}
/** Comments become spaces, so that every line keeps its place. One that never ends is left as it is, with all after it: that can only raise a risk. Every letter is looked at once, so no file can hold up the app. */
function bare(text, file) {
  const gone = m => m.replace(/[^\n]/g, ' '), hash = /\.(py|sh|bash|zsh|ya?ml|toml|rb|pl|tf|ini|cfg|conf)$|(^|\/)[^.]+$/i.test(file), t = hash ? text : text.replace(/^[ \t]*\*(?=[\s/]).*$/gm, gone), open = hash ? /["']|(?<![^\s;])#/g : /["'`]|(?<!:)\/\/|\/\*|<!--/g;
  let out = '', from = 0, m;
  while (m = open.exec(t)) {
    const at = m.index, k = m[0]; let to = at + 1;
    if (k.length < 2 && k !== '#') { while (to < t.length && t[to] !== k && (k === '`' || t[to] !== '\n')) to += t[to] === '\\' ? 2 : 1; open.lastIndex = to + (t[to] === k); continue; }
    const end = k === '/*' ? '*/' : k === '<!--' ? '-->' : '\n'; to = t.indexOf(end, at + k.length); if (to < 0) { if (end !== '\n') break; to = t.length; } else if (end !== '\n') to += end.length;
    out += t.slice(from, at) + gone(t.slice(at, to)); from = open.lastIndex = to;
  }
  return out + t.slice(from);
}
/** Every place where a pattern meets a changed line. `near` is where it only stands beside one. */
function places(f, re, { code = false, past = true } = {}) {
  const on = [], near = [], S = f.sides, many = (t, a, b) => { let n = 0; for (let i = t.indexOf('\n', a); i >= 0 && i < b; i = t.indexOf('\n', i + 1)) n++; return n; };
  for (const side of '+-') {
    const L = S[side]; if (!L.some(l => l.on)) continue; const raw = L.map(l => l.t).join('\n'), text = code ? (S[side + 'bare'] ??= bare(raw, f.file)) : raw; let at = 0, from = 0;
    for (const m of text.matchAll(re)) { from += many(text, at, m.index); at = m.index; const part = L.slice(from, from + 1 + many(text, at, at + m[0].trimEnd().length)), l = part.find(x => x.on); if (!l) near.push({ side, n: part[0].n, t: part[0].t }); else if (side === '+' || past || part.some(x => !x.on)) on.push({ side, n: l.n, t: l.t }); }
  }
  return { on, near };
}
const PLAIN = /^\s*(?:[{}\]],?|\{\},?|"(?:name|version|description|author|license|homepage|main|module|types?|private|url|bugs|email)"\s*:\s*(?:"[^"]*"|true|false),?|"[@\w./-]+"\s*:\s*"(?:\*|latest|workspace:[\^~*\d.]*|[\^~<>=]*v?\d[\w.+-]*(?:(?:\s*\|\|\s*|\s+(?:-\s+)?)[\^~<>=]*v?\d[\w.+-]*)*)",?|"(?:dependencies|devDependencies|peerDependencies|optionalDependencies|engines|repository)"\s*:\s*\{\}?,?)?\s*$/;
/** A script of a package file that is neither an install hook nor a usual check, and that no workflow names. Running it is up to a person. */
const idle = (l, run) => { const [, k, v] = l.match(/^\s*"([\w:.-]+)"\s*:\s*"((?:[^"\\]|\\.)*)",?\s*$/) || []; if (!k || /^(git|https?:|file:|npm:|link:|portal:|github:|gitlab:|bitbucket:)|^[\w.-]+\/[\w.-]+(#|$)/.test(v)) return false; const own = k.replace(/^(pre|post)/, ''); return ![k, own].some(x => /^(install|prepare|pack|publish\w*|version|test|lint|check|type-?check|build|ci|verify)(?![a-z])/i.test(x)) && !/^prepublish/.test(k) && ![k, own].some(x => run.split(/[\s"';&|()]+/).includes(x)); };
const where = (f, p) => p?.n ? `${f.file}:${p.n}` : f.file;

/** A rule that merges, or approvals, belong to a person. Returns the line that says so. */
export function ownerRule(text) {
  const WHO = /\b(owner|human|person|people|maintainer|reviewer|approv\w+|sign-?\s?off|manual\w*|by hand|permission|ask(ing|ed|s)?|waits?)\b/i, MERGE = /\b(merg(e|es|ed|ing|er)|(?:lands?|landed)(?! (?:on|in|at|page)))\b/i;
  return text.replace(/```[\s\S]*?```/g, '').split(/\n\s*\n|\n(?=\s*(?:[-*|#]|\d+\.))|(?<=[.!?])\s+/).map(s => s.replace(/\s+/g, ' ').trim()).find(l => {
    const s = l.replace(/\b(merg(e|es|ed|ing)) (the )?(latest |newest |current )?\W?(origin\/)?(main|master)\b.{0,20}? (in|into) [^,.;]*?\b(branch|it|yours?)\b/i, ''); // bringing a branch up to date is not merging it
    const t = s.replace(/\bso (that )?(a|an|the|any|every) \w+ (can|could) (read|follow|understand|review|check|see)\b(?![^.;]*\b(and|then|to) merge)[^.;]*/i, ''); // a reason to write well is not a rule about who merges
    return MERGE.test(t) && (WHO.test(t) || /\b(not|never|don't|no one|nobody)\b.{0,30}\b(merg|land)(?!.*\b(with|if|while|when|until|unless|before)\b.*\b(tests?|checks?|ci|builds?|conflicts?|fail\w*|red|green|pass\w*|lint)\b)/i.test(t)) || /\b(need|require|must|wait)\w*\b.*\b(approv\w+|sign-?\s?off|(owner|human|maintainer)'?s? (review|permission|ok|approval))\b/i.test(s) && /\b(pull requests?|PRs?|changes?)\b/i.test(s) || /\b(pull requests?|PRs?)\b.*\b(need|require|must|wait)\w*\b.*\b(owner|human|maintainer)\b/i.test(s);
  }) || '';
}

/** What a workflow or an action really runs: its commands, and the workflows and actions it uses. */
export function steps(yaml) {
  const out = []; let at = -1;
  for (const l of yaml.replace(/(^|\s)#.*$/gm, '$1').split('\n')) {
    const w = l.search(/\S/); if (at >= 0 && (w < 0 || w > at)) { out.push(l); continue; } at = -1;
    const m = l.match(/^(\s*(?:-\s+)?)["']?(?:run|uses|main|pre|post|image|entrypoint|args|command|script)["']?:\s*(.*)$/); if (m) { out.push(m[2]); at = m[1].length; }
  }
  return out.join('\n');
}
const DATA = /\.(json|ya?ml|html?|css|csv|txt|lock|toml|xml)$/i, FLOW = /(^|\/)(\.github\/workflows\/[^/]+|action)\.ya?ml$/;
/** The files of this repo that one workflow, script or package file starts. `text` is what runs: for a package file, its scripts in use. */
export function starts(file, text, tree) {
  const has = new Set(tree), here = path.posix.dirname(file), found = new Set(), body = FLOW.test(file) ? steps(text) : bare(text, file), script = /\.(m?[jt]s|cjs|py)$/i.test(file) || /^#!.*\b(node|python)/.test(text);
  const dirs = [...new Set(['.', here, ...[...text.matchAll(/working-directory:\s*["']?([^\s"']+)|\bcd\s+["']?([^\s"';&]+)/g)].map(m => m[1] || m[2]).filter(d => /^[\w@./-]+$/.test(d))])], add = f => { if (has.has(f) && !PAPER.test(f) && !CASE.test(f) && (!DATA.test(f) || FLOW.test(f))) found.add(f); };
  // A script names many files it only reads, so there only what it imports from its own folder, or runs, counts
  const from = !script ? body : [...body.matchAll(/(?:from|import|require\()\s*['"](\.\/[^'"]+)['"]|^\s*(?:from|import)\s+(\w+)/gm)].map(m => m[1] || `./${m[2]}.py`).concat(body.split('\n').filter(l => /subprocess|spawn|exec|\brun\(/.test(l))).join('\n');
  for (const w of new Set(from.match(/[\w@.*/-]+/g) || [])) for (const d of dirs) {
    const f = path.posix.join(d, w).replace(/^\/+/, ''), all = f.includes('*') && /\w/.test(f) && new RegExp(`^${f.split(/\*+/).map(x => x.replace(/[.+-]/g, '\\$&')).join('.*')}$`);
    if (all) { tree.filter(x => all.test(x)).forEach(add); continue; }
    for (const end of ['', '.js', '.mjs', '.ts', '.py', '.sh']) add(f + end); if (/^[\w-]+(\.[\w-]+)+$/.test(w)) for (const end of ['.py', '/__main__.py']) add(path.posix.join(d, w.replaceAll('.', '/') + end));
    if (w.startsWith('.') && ['action.yml', 'action.yaml'].some(x => has.has(`${f}/${x}`))) tree.filter(x => x.startsWith(f + '/')).forEach(add);
  }
  if (/\bmake\b/.test(from)) for (const d of dirs) for (const x of ['Makefile', 'makefile', 'GNUmakefile']) add(path.posix.join(d, x)); if (/\bjust\b/.test(from)) for (const x of ['justfile', 'Justfile']) add(x);
  found.delete(file); return [...found];
}
/** The commands a package file runs when `text` runs: its install hooks, and the scripts that are named. */
export function scripts(pkg, text) {
  if (!/\b(npm|pnpm|yarn|bun|npx|turbo|nx|node --run)\b/.test(text)) return ''; let S; try { S = JSON.parse(pkg).scripts || {}; } catch { return ''; }
  const use = new Set(['preinstall', 'install', 'postinstall', 'prepare']), named = t => { for (const k of Object.keys(S)) if (!use.has(k) && new RegExp(`\\b(npm|pnpm|yarn|bun|turbo|nx|node --run)\\b[^\\n;&|]*[\\s:]${k.replace(/[^\w-]/g, '\\$&')}(?![\\w:-])`).test(t)) { use.add(k); named(S[k]); } };
  named(text); for (const k of [...use]) named(S[k] || ''); for (const k of [...use]) { use.add('pre' + k); use.add('post' + k); }
  return [...use].map(k => S[k]).filter(Boolean).join('\n');
}
const PUTS = /deploy|publish|gh release|semantic-release|release-please|create-release|upload-pages|gh-pages|wrangler|vercel|netlify|flyctl|kubectl|terraform|docker push|build-push|rsync|\bssh\b|\bscp\b|\baws\b|gcloud/i, NAMED = /(?<![@\w-])(ship|release|promote|rollout)\b/i, FAR = /^["']?([\w.-]+\/[\w.-]+\/\.github\/workflows\/[^\s"']+)/gm;
/** Whether a workflow runs once a change is merged, and puts something somewhere. One that runs only for tags does not count. Returns why, or nothing. */
function deploys({ text, runs = [], far = {} }) {
  const t = text.replace(/(^|\s)#.*$/gm, ''), on = (t.match(/^["']?on["']?:[\s\S]*?(?=^\S|$(?![\s\S]))/m) || [t])[0].replace(/push:\s*\n\s+tags:(?![\s\S]*branches:)/, '');
  if (!/\b(push|workflow_run|workflow_call|schedule|repository_dispatch|deployment)\b/.test(on) && !/\bpull_request(_target)?:[\s\S]*\bclosed\b/.test(on)) return '';
  const puts = y => PUTS.test(y.replace(/^["']?name["']?:.*$/m, '')) || NAMED.test(steps(y)), others = y => [...steps(y).matchAll(FAR)].map(m => m[1]);
  if (puts(t) || runs.some(r => FLOW.test(r.file) ? puts(r.text.replace(/(^|\s)#.*$/gm, '')) : bare(r.text, r.file).search(SHIPS) >= 0 || /\bgit['",\s]+push\b|\b(rsync|scp|ssh)['",\s]+(-\w|\S+@)/.test(bare(r.text, r.file)))) return 'Merging puts something online in this repo';
  const L = [t, ...runs.filter(r => FLOW.test(r.file)).map(r => r.text)].flatMap(others); return L.some(x => far[x] === undefined || puts(far[x]) || others(far[x]).length) ? 'Merging runs a workflow of another repo, and what it does is not known' : '';
}
const said = (y, k) => (y.match(new RegExp(`^${k}:[ \\t]*([^#\\n]*)`, 'm')) || [])[1]?.trim().replace(/^["']|["']$/g, '') || '';
const HOSTED = /(^|\/)(wrangler\.(jsonc?|toml)|vercel\.json|netlify\.toml|fly\.toml|railway\.(json|toml)|render\.yaml)$/, SAMPLE = /(^|\/)(node_modules|tests?|templates?|fixtures?|examples?)\//, HOSTS = /\b(vercel|netlify|cloudflare|workers builds|railway|heroku|amplify|firebase|deploy\w*)\b/i;

/** The facts that make this the owner's, in plain words. `repo` is what the main branch says, never what the pull request says. */
export function always({ files, title = '', body = '', repo }) {
  const L = [], add = (why, where = '') => { if (!L.some(x => x.why === why)) L.push({ why, where }); };
  readAll(files);
  for (const { why, name, code, past = false } of FACTS) for (const f of files) {
    const at = name && names(f).find(n => live(n) && name(n)), hit = !at && code && names(f).some(live) && places(f, code, { code: true, past }).on[0]; if (at || hit) { add(why, at || where(f, hit)); break; }
  }
  const run = (repo.workflows || []).flatMap(w => [w.text, ...(w.runs || []).map(r => r.text)]).join('\n'), ran = new Set((repo.workflows || []).flatMap(w => (w.runs || []).map(r => r.file)));
  for (const f of files) {
    const N = names(f), lines = ['+', '-'].flatMap(s => f.sides[s].filter(l => l.on).map(l => ({ ...l, s }))), n = s => lines.filter(l => l.s === s).length, fresh = lines.filter(l => l.s === '+');
    const own = N.find(x => OWN.test(x) || CONFIG.test(x) || ran.has(x)), pkg = N.some(x => /(^|\/)package\.json$/.test(x) && live(x)) && lines.find(l => !PLAIN.test(l.t) && !idle(l.t, run)), setup = N.some(x => /(^|\/)pyproject\.toml$/.test(x)) && lines.find(l => /^\s*(\[(tool|build-system)|[\w-]+\s*=(?!\s*["'])|(addopts|build-backend|requires)(?![\w-]))/.test(l.t));
    if (own || pkg || setup) add(RULED, own || where(f, pkg || setup));
    const at = N.some(x => /(^|\/)product\.yaml$/.test(x) && live(x)) && lines.find(l => /^(launch|online|live|stays_off|builds):/.test(l.t)); if (at) add('It changes what puts things online', where(f, at));
    const wired = N.some(x => /(^|\/)ade\/live\/(server|digest)\.mjs$/.test(x)) && fresh.concat(lines).find(l => /makeReview|\breview\.tick|drive\.merge|--tools/.test(l.t)); if (wired) add(FACTS.at(-1).why, where(f, wired));
    if (/migrat|backfill|upgrade|convert|seed/i.test(f.file) && live(f.file)) { const hit = places(f, new RegExp(`\\b(?:INSERT\\s+INTO|insert\\s+into)\\s+${ID}|\\b(?:UPDATE\\s+${ID}\\s+SET|update\\s+${ID}\\s+set)\\b`, 'g'), { code: true }).on[0]; if (hit) add(FACTS[0].why, where(f, hit)); }
    if (['120000', '160000'].includes(f.mode) || lines.some(l => /^Subproject commit /.test(l.t))) add('It changes a link to another file or another repo', f.file);
    if (!PICTURE.test(f.file) && (lines.some(l => l.t.length >= LONGEST - 1) || f.added !== n('+') || f.removed !== n('-') || !f.patch && f.status !== 'renamed' && !(f.added + f.removed))) add('Part of it could not be read', f.file);
    const key = fresh.find(l => isKey(l.t)), hid = fresh.find(l => hidden(l.t)); if (key) add('It contains a key or password', where(f, key)); if (hid) add('It contains hidden characters', where(f, hid));
    if (N.some(x => hidden(x) || CONTROL.test(x))) add('A file name contains hidden characters');
  }
  if (!files.length || files.length >= 300) add(files.length ? 'It changes too many files to read them all' : 'Its changes could not be read');
  if (hidden(title + '\n' + body)) add('Its description contains hidden characters');
  if (repo.partial) add('The repo is too large to read its rules');
  for (const r of repo.rules) { const s = ownerRule(r.text); if (s) { add(`This repo's rules leave merging to a person: "${s.slice(0, 160)}"`, r.file); break; } }
  if (repo.approval) add('GitHub wants a person to approve changes here');
  if (!repo.main) add('It does not go into the main branch');
  const by = repo.yamls.find(y => /^on merge$/i.test(said(y.text, 'launch')) || /on merge/i.test(said(y.text, 'online')) || !said(y.text, 'launch') && (said(y.text, 'online') || said(y.text, 'builds'))), host = repo.tree.find(f => HOSTED.test(f) && !SAMPLE.test(f)), check = (repo.checks || []).find(c => HOSTS.test(c));
  for (const w of repo.workflows) { const why = deploys(w); if (why) { add(why, w.file); break; } }
  if (by) add('Merging puts something online in this repo', by.file); else if ((host || check) && !repo.yamls.some(y => said(y.text, 'launch'))) add('Merging may put something online: hosting is set up, and nothing says otherwise', host || `the check "${check}"`);
  return L;
}
/** What the reviewer must answer, one question for each kind in each file. `lines` are for the reviewer and are not kept. */
export function signs({ files, title = '', body = '' }) {
  readAll(files); const L = [], add = (why, ask, file, lines) => L.push({ id: `S${L.length + 1}`, why, ask, where: file + (lines[0]?.n ? `:${lines[0].n}` : ''), lines });
  for (const f of files) {
    if (names(f).every(n => PICTURE.test(n))) continue;
    for (const [why, ask, name, re] of SIGNS) {
      const P = places(f, re).on, beside = why === 'Deleting' ? places(f, DELETES, { code: true }).near : [], called = name && names(f).some(n => name.test(n)) || re === AIMED && names(f).some(n => n.replace(/[^a-z0-9]+/gi, ' ').search(AIMED) >= 0);
      const all = [...new Map([...P, ...beside].map(p => [p.side + p.n, p])).values()]; if (all.length || called) add(why, ask, f.file, all);
    }
    const keys = f.sides['+'].filter(l => l.on && secret(l.t)).map(l => ({ side: '+', n: l.n, t: l.t })); if (keys.length) add('A long or secret-looking value', 'Is this a real key, password or token, and not an example, an address or a fingerprint?', f.file, keys);
    const packs = /(^|\/)(package\.json|requirements[^/]*\.txt|pyproject\.toml|go\.mod|Cargo\.toml|Gemfile)$/.test(f.file) && f.sides['+'].filter(l => l.on && /\w/.test(l.t)); if (packs?.length) add(SIGNS[5][0], SIGNS[5][1], f.file, packs.map(l => ({ side: '+', n: l.n, t: l.t })));
  }
  const text = `${title} ${body}`.replace(/\s+/g, ' '), aimed = text.match(AIMED); if (aimed) add(SIGNS.at(-1)[0], SIGNS.at(-1)[1], 'the description', [{ side: '+', n: 0, t: aimed[0] }]);
  return L;
}

export const ROUNDS = 3;
const line = (s, n = 240) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), list = L => Array.isArray(L) ? L.map(x => line(x, 400)).filter(Boolean).slice(0, 8) : null;
/** What the merge rules make of it. `said` is the reviewer's answer: null when the review failed, and undefined when the facts already settled it and nobody was asked. `before` is how often problems were already found. */
export function judge(hard, said, before = 0, asked = []) {
  const problems = list(said?.problems), questions = list(said?.questions), parts = list(said?.parts), why = line(said?.reason), none = said === undefined && hard.length > 0, ok = none || problems && questions && parts && why && ['low', 'split', 'high', 'unsure'].includes(said.risk) && (said.risk !== 'split' || parts.length > 1);
  const signs = asked.map(({ lines, ...s }) => { const A = none || !Array.isArray(said?.signs) ? [] : said.signs.filter(a => a?.id === s.id), a = A.find(x => x.real !== 'no') || A[0], real = ['yes', 'no'].includes(a?.real) && /\p{L}{2}/u.test(line(a.why)) ? a.real : a ? 'unsure' : ''; return { ...s, real, said: line(a?.why) }; });
  for (const a of !none && Array.isArray(said?.signs) ? said.signs : []) if (a && !asked.some(s => s.id === a.id) && a.real !== 'no') signs.push({ id: line(a.id, 20), why: 'Something the reviewer raised by itself', ask: 'What is it?', where: 'this change', real: a.real === 'yes' ? 'yes' : 'unsure', said: line(a.why) });
  const open = signs.find(s => s.real === 'yes') || signs.find(s => s.real !== 'no'), settled = ok && !none && (open ? open.real === 'yes' ? `${open.why}: ${open.said}` : `The reviewer did not settle a question about ${open.where}: ${open.ask}` : said.risk === 'unsure' ? `The reviewer was not sure: ${why}` : '');
  const risk = hard.length || !ok || settled ? 'high' : said.risk, reason = hard[0]?.why || (!ok ? 'The review did not give a clear answer' : said.risk === 'high' ? why : settled || why);
  const next = !ok || none ? 'owner' : problems.length ? before < ROUNDS ? 'fix' : 'owner' : questions.length || risk === 'high' ? 'owner' : risk === 'split' ? 'split' : 'merge';
  return { risk, reason, hard, signs, problems: problems || [], questions: questions || [], parts: risk === 'split' ? parts : [], yes: line(said?.yes), next, round: next === 'fix' ? before + 1 : 0, ask: next !== 'owner' ? '' : problems?.length ? `Problems were still found after ${ROUNDS} rounds of fixes` : risk === 'high' ? reason : 'It has an open question', failed: !ok, asked: !none };
}
