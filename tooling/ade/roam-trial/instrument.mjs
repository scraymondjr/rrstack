import { readFileSync, writeFileSync } from 'node:fs';
const f='node_modules/@earendil-works/pi-roam/src/api/v1/testing/faux-model-provider/worker.ts';
let s=readFileSync(f,'utf8');
const a='faux.setResponses([answerOf(script[Math.min(answered, script.length - 1)] ?? "ok")]);';
if(!s.includes(a)) throw new Error('faux provider changed');
s=s.replace(a,`const step = ruled(model.id, context) ?? { answer: script[Math.min(answered, script.length - 1)] ?? "ok", delay: 0 };
			faux.setResponses([async () => { if (step.delay > 0) await new Promise((d) => setTimeout(d, step.delay)); return answerOf(step.answer); }]);`);
s=`import { appendFileSync, existsSync, readFileSync } from "node:fs";\n`+s+`
/** Trial only: records each request, and answers by rule from a file. */
function ruled(model: string, context: any): { answer: string; delay: number } | undefined {
	const at = process.env.ADE_TRACE ?? "/tmp/ade-trace.jsonl";
	appendFileSync(at, JSON.stringify({ t: Date.now(), pid: process.pid, model, context }) + "\\n");
	if (!existsSync("/tmp/ade-rules.json")) return undefined;
	const last = context.messages.at(-1);
	const text = JSON.stringify(last?.content ?? "");
	const role = last?.role;
	const rules = JSON.parse(readFileSync("/tmp/ade-rules.json", "utf8")) as { on: string; main?: boolean; match: string; answer: string; delay?: number }[];
	const rule = rules.find((r) => r.on === role && (r.main === undefined || r.main === JSON.stringify(context.tools ?? context).includes('"topics"')) && new RegExp(r.match).test(text));
	return rule === undefined ? undefined : { answer: rule.answer, delay: rule.delay ?? 0 };
}
`;
writeFileSync(f,s);
