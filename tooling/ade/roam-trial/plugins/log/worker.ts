// The ADE's own command does all the work, so log.jsonl stays the one record and keeps one set of rules.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { contribute, defineFacet, obj, oneOf, opt, str } from "@earendil-works/pi-roam/v1";
import { defineExtension, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import { defineTool, HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";
import { logPlugin } from "./plugin.ts";

const COMMAND = `${process.env.ADE_HOME ?? "/app/ade"}/log.mjs`;
async function run(args: string[]) {
	const { stdout } = await promisify(execFile)(process.execPath, [COMMAND, ...args], { maxBuffer: 10_000_000 });
	return { output: [{ type: "text" as const, text: stdout }], structuredOutput: stdout };
}
const options = (values: Record<string, string | undefined>) =>
	Object.entries(values).flatMap(([key, value]) => (value === undefined ? [] : [`--${key}=${value}`]));

export default defineFacet((host) => {
	contribute(host, logPlugin.id("agent"), (self) => {
		const { session } = self.registry(WorkerRuntime).value;
		self.contribute(HarnessPlugins, [
			defineExtension({
				name: logPlugin.id("tools"),
				tools: [
					defineTool({
						name: "activity_add",
						description: "Records in the ADE activity log what you did and why.",
						direct: true,
						parameters: obj({ what: str(), why: str(), project: opt(str()) }),
						structuredOutputSchema: str(),
						execute: ({ what, why, project }) => run(["add", "--actor=agent", ...options({ what, why, project, session })]),
					}),
					defineTool({
						name: "activity_search",
						description: "Searches the ADE activity log by text, actor, project and UTC dates (YYYY-MM-DD).",
						direct: true,
						parameters: obj({ words: opt(str()), actor: opt(oneOf("person", "agent", "rule")), project: opt(str()), from: opt(str()), to: opt(str()) }),
						structuredOutputSchema: str(),
						execute: ({ words, ...rest }) => run(["search", ...options(rest), "--", ...(words === undefined ? [] : [words])]),
					}),
				],
			}),
		]);
	});
});
