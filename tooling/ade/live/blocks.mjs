// The pieces an agent can build a step from. It says which pieces it wants, and the ADE draws them, so an agent can
// put a picture, a QR code or a question in a step without ever sending HTML or script to the page.
const S = d => ({ type: 'string', description: d }), arr = (items, description) => ({ type: 'array', items, description }), cut = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n);
export const KINDS = ['text', 'picture', 'compare', 'qr', 'link', 'command', 'checklist', 'choice', 'answer', 'status'];
export const ASKS = ['checklist', 'choice', 'answer'];
const BLOCK = { type: 'object', additionalProperties: false, required: ['type'], properties: {
  type: { type: 'string', enum: KINDS, description: 'text: markdown. picture: one image file. compare: before and after images. qr: a link drawn as a QR code to scan with a phone. link: a link to open on this computer. command: something to copy into a terminal. checklist: things to tick. choice: pick one option, or the owner writes their own answer under "Something else", which is always there. answer: a box to type or paste into. status: what is happening now' },
  text: S('For text, command, status'), url: S('For qr and link. An https address'), label: S('For qr, link, picture: a short name'), file: S('For picture: full path of a png, jpg or webp on this computer. The ADE keeps a copy'), before: S('For compare: image path'), after: S('For compare: image path'),
  question: S('For choice, answer and checklist: what you ask, clear on its own'), items: arr({ type: 'string' }, 'For checklist'), options: arr({ type: 'string' }, 'For choice, 2 to 6. Do not add "Something else" or an answer box for it: every choice already has one'), recommended: S('For choice: the option you recommend, word for word'), example: S('For answer: an example of what to type'), optional: { type: 'boolean', description: 'For choice and answer: can be left empty' }, state: { type: 'string', enum: ['waiting', 'good', 'problem'], description: 'For status' },
} };
export const STEP = { type: 'object', additionalProperties: false, required: ['title', 'blocks'], properties: { title: S('Starts with a verb, under 9 words'), blocks: arr(BLOCK, 'In the order to show them. Up to 12'), private: { type: 'boolean', description: 'True if a picture, QR code or link holds a one-time code. Its pieces are deleted when the step is done' } } };

const HIDDEN = /[?#&/](?:[\w-]*(?:token|key|secret|code|auth|password|sig)[\w-]*)=|[?#].{24,}|#[^#]*=|\/\/[^/]*@/i;
export const plainLink = url => url.length < 600 && !HIDDEN.test(url);

/** Check an agent's pieces and keep copies of its pictures. Throws in words the agent can act on. */
export function build(raw, isPrivate, keep) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 12) throw new Error('Give 1 to 12 blocks.');
  const need = (b, k, n) => { const v = typeof b[k] === 'string' ? cut(b[k], n) : ''; if (!v) throw new Error(`A ${b.type} block needs "${k}".`); return v; };
  const web = b => { const u = need(b, 'url', 2000); let ok = false; try { ok = new URL(u).protocol === 'https:'; } catch { /* not an address */ } if (!ok) throw new Error('Links must start with https://.'); if (!isPrivate && !plainLink(u)) throw new Error('That link seems to hold a code. Set "private" on the step, so it is deleted when the step is done.'); return u; };
  const texts = (b, k, min, max) => { if (!Array.isArray(b[k]) || b[k].some(x => typeof x !== 'string' || !x.trim())) throw new Error(`A ${b.type} block needs "${k}", a list of texts.`); if (b[k].length < min || b[k].length > max) throw new Error(`"${k}" takes ${min} to ${max}.`); return b[k].map(x => cut(x, 300)); };
  const label = b => cut(b.label, 120);
  const make = {
    text: b => ({ text: need(b, 'text', 4000) }), status: b => ({ text: need(b, 'text', 300), state: ['good', 'problem'].includes(b.state) ? b.state : 'waiting' }), command: b => { const text = need(b, 'text', 2000); if (text.includes('\n')) throw new Error('One command, on one line.'); return { text }; },
    qr: b => ({ url: web(b), label: label(b) }), link: b => ({ url: web(b), label: label(b) || web(b) }),
    picture: b => ({ file: need(b, 'file', 1000), label: label(b) }), compare: b => ({ before: need(b, 'before', 1000), after: need(b, 'after', 1000) }),
    checklist: b => ({ question: cut(b.question, 300), items: texts(b, 'items', 1, 12) }), choice: b => { const options = texts(b, 'options', 2, 6); return { question: need(b, 'question', 400), options, recommended: options.indexOf(cut(b.recommended, 300)), optional: b.optional === true }; },
    answer: b => ({ question: need(b, 'question', 400), example: cut(b.example, 300), optional: b.optional === true }),
  };
  const L = raw.map(b => { if (typeof b?.type !== 'string' || !Object.hasOwn(make, b.type)) throw new Error(`"type" must be one of: ${KINDS.join(', ')}.`); return { type: b.type, ...make[b.type](b) }; });
  for (const b of L) for (const k of ['file', 'before', 'after']) if (b[k]) b[k] = keep(b[k]); // only once every piece is right
  return L;
}
export const filesOf = s => (Array.isArray(s.blocks) ? s.blocks : []).flatMap(b => [b.file, b.before, b.after].filter(Boolean).map(f => f.as));

/** What a person typed, as it may reach a terminal: no control characters, only line breaks. */
export const clean = s => s.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '');
/** Answered, but the chat that asked never got it. */
export const unsent = s => !!(s.done && s.result && s.note && !s.told);

/** Put one answer in its place. Returns what to keep. For a choice, a number is an option and a text is the person's own words, which stay when they pick an option again. `last` is the option picked before their own words. */
export function answer(b, v, was) {
  if (b?.type === 'answer' && typeof v === 'string') return clean(v).slice(0, 8000);
  if (b?.type === 'choice' && Number.isInteger(v) && v >= 0 && v < b.options.length) return was?.own ? { pick: v, own: was.own } : v;
  if (b?.type === 'choice' && typeof v === 'string') { const last = was?.last ?? was?.pick ?? was; return { pick: -1, own: clean(v).slice(0, 8000), ...(last >= 0 && { last }) }; }
  if (b?.type === 'checklist' && Array.isArray(v)) return b.items.map((_, i) => v[i] === true);
  throw new Error('That does not fit this question.');
}
const own = (b, v) => b.type === 'choice' && v?.pick === -1, empty = (b, v) => own(b, v) ? !v.own.trim() : b.type === 'choice' ? v === undefined : b.type === 'answer' ? !v?.trim() : false;
/** What the person said, as data for the agent. Throws if something it needs is missing. */
export function answers(s) {
  return (s.blocks || []).map((b, i) => [b, s.values?.[i]]).filter(([b]) => ASKS.includes(b.type)).map(([b, v]) => {
    if (empty(b, v) && !b.optional) throw new Error(`${own(b, v) ? 'Write your own answer first, because an empty box is not one' : 'Answer this first'}: ${b.question}`);
    if (own(b, v) && !empty(b, v)) return { question: b.question, answer: v.own.trim(), own: true };
    return { question: b.question || 'Checklist', answer: b.type === 'choice' ? b.options[own(b, v) ? v.last : v?.pick ?? v] ?? '' : b.type === 'answer' ? (v || '').trim() : b.items.map((text, n) => ({ text, done: v?.[n] === true })) };
  });
}
export const inWords = L => L.map(a => `- ${a.question}\n${Array.isArray(a.answer) ? a.answer.map(x => `  [${x.done ? 'x' : ' '}] ${x.text}`).join('\n') : `  ${a.own ? 'In their own words: ' : ''}${a.answer.replace(/\n/g, '\n  ') || '(left empty)'}`}`).join('\n');
