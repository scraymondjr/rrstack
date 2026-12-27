// Gives every chat but a thread the `topics` tool. A thread gets nothing from this plugin, so it doesn't know it is one.
import { contribute, defineFacet, str, until, untilAborted } from "@earendil-works/pi-roam/v1";
import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { chord, defineExtension, type EntryRecord, type Extension } from "@earendil-works/pi-roam/v1/worker";
import { againWhen, defineTool, HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";
import { Call, Desk } from "./own.ts";
import { threadsPlugin } from "./plugin.ts";
import { TOPICS } from "./prompt.ts";

function wordsOf(entry: EntryRecord): string {
	const message = entry.model?.[0];
	if (message?.role !== "user") return "";
	return typeof message.content === "string"
		? message.content
		: message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

const topics = defineTool({
	name: "topics",
	description: TOPICS,
	direct: true,
	scope: "main",
	parameters: Call,
	structuredOutputSchema: str(),
	execute: async (args, api, context) => {
		const { items } = await api.commit(
			(tx) => tx.scanEntries({ conversationId: api.conversationId, order: "descending" }, 100),
			context,
		);
		const newest = items.find((entry) => inputAuthor(entry)?.kind === "person");
		const author = newest === undefined ? undefined : inputAuthor(newest);
		if (newest === undefined || author?.kind !== "person") throw new Error("No message of the person's to pass on.");
		if (!wordsOf(newest).includes(args.quote)) {
			throw new Error("quote must be copied word for word from the person's newest message. Add nothing.");
		}
		const text = await chord(
			async (ctx) =>
				(await ctx.get(Desk, {})).act(
					{ call: String(api.taskId), args, person: author.person, personName: author.name ?? "" },
					ctx,
				),
			context,
		);
		return { output: [{ type: "text", text }], structuredOutput: text };
	},
});

export default defineFacet((host) => {
	contribute(host, threadsPlugin.id("agent"), (self) => {
		const desk = self.get(Desk, {});
		const given = self.writable<readonly Extension[]>([]);
		self.contribute(HarnessPlugins, given);
		const extension = defineExtension({ name: threadsPlugin.id("topics"), tools: [topics] });
		self.onLive(async (ctx) => {
			const look = () => given.set(desk.isThread.value === false ? [extension] : []);
			const stop = againWhen([desk.isThread], (now) => now)(look);
			await until(desk.isThread, (now) => now !== undefined, ctx);
			look();
			await untilAborted(ctx);
			stop();
		});
	});
});
