import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { type SessionId, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { ids, testModelProvider } from "@earendil-works/pi-roam/v1/testing";
import { Store } from "../plugins/threads/server.ts";
import { call, context, plugin, rules, trace, Trial } from "./lib.ts";

const CANARY = "marigold-7";
const WS = "How do WebSockets differ from server-sent events?", BREAD = "what is a good sourdough recipe?", PROXY = "Do proxies break them?";
const T = (action: string, name: string, quote: string, more = {}) => call("topics", { action, name, quote, ...more });
const main = (match: string, answer: string) => ({ on: "user", main: true, match, answer });
let x: Trial, app: SessionId;
const rows = () => x.server(async (ctx) => (await ctx.get(Store, {})).list({ main: app }, ctx));
const thread = async (name: string) => (await rows()).find((r) => r.name === name)!.session;
const of = (needle: string, isMain: boolean) => trace().filter((s) => JSON.stringify(s.context.messages).includes(needle) && JSON.stringify(s.context.tools ?? s.context).includes('"topics"') === isMain);

before(async () => {
	rules([
		main("Bring the WebSockets", T("bring", "WebSockets", "Bring the WebSockets answer here")),
		main("Tell the bread thread", T("share", "Sourdough", "Tell the bread thread our launch date", { context: "Launch is 3 March." })),
		main("Paraphrase", T("open", "Bad quote", "words the person never typed")),
		main("Again WebSockets", T("open", "websockets", "Again WebSockets")),
		main("After rename", T("send", "Live updates", "After rename: and SSE?")),
		main("Regarding WebSockets", T("send", "WebSockets", PROXY)),
		main("How do WebSockets", T("open", "WebSockets", WS)),
		main("sourdough", T("open", "Sourdough", BREAD)),
		main("storage did we pick", "SQLite."),
		{ on: "toolResult", main: true, match: "", answer: "Done in main." },
		{ on: "user", main: false, match: "WebSockets differ", answer: "WebSockets go both ways.", delay: 6000 },
		{ on: "user", main: false, match: "sourdough", answer: "Flour, water, salt.", delay: 6000 },
		{ on: "user", main: false, match: "^(?!.*another model)", answer: "Thread reply." },
		main("", "Noted."),
	]);
	x = await new Trial().start([plugin("threads")]);
	app = await x.session("Tally app");
	await x.say(app, `We are building Tally, a habit tracker on SQLite. Codeword ${CANARY}.`);
	await x.settled(app, 1);
});
after(() => x?.close());

it("R-1.1 a side question, and one inside a mixed message, get their own named threads", async () => {
	await x.say(app, WS); await x.settled(app, 2);
	await x.say(app, `Add a streak counter to the home screen. Also, ${BREAD}`); await x.settled(app, 3);
	assert.deepEqual((await rows()).map((r) => r.name).sort(), ["Sourdough", "WebSockets"]);
});
it("R-1.2 main answers while two threads work", async () => {
	const at = Date.now();
	await x.say(app, "Which storage did we pick?");
	const s = await x.settled(app, 4);
	assert.equal(s.answers.at(-1)!.text, "SQLite.");
	const states = await Promise.all(["WebSockets", "Sourdough"].map(async (n) => (await x.state(await thread(n))).state));
	console.log(`main answered in ${Date.now() - at} ms; threads: ${states}`);
	assert.deepEqual(states, ["working", "working"]);
});
it("R-1.5 a thread's first model call holds only the person's words on the topic", async () => {
	await x.settled(await thread("WebSockets"), 1); await x.settled(await thread("Sourdough"), 1);
	const first = of("sourdough", false)[0]!, all = JSON.stringify(first.context);
	assert.ok(all.includes(BREAD));
	for (const leak of [CANARY, "Tally", "streak counter", "WebSockets", "SQLite"]) assert.ok(!all.includes(leak), `leaked ${leak}`);
	assert.ok(!all.includes('"topics"'), "thread has the topics tool");
});
it("R-1.7 finished threads neither wake main nor show in its next request", async () => {
	const before = of(CANARY, true).length;
	await new Promise((d) => setTimeout(d, 2000));
	assert.equal(of(CANARY, true).length, before, "main was woken");
	await x.say(app, "Anything else?"); await x.settled(app, 5);
	const last = JSON.stringify(of(CANARY, true).at(-1)!.context);
	assert.ok(!last.includes("WebSockets go both ways") && !last.includes("Flour, water"));
});
it("R-1.4 a follow-up in main reaches the thread, with no duplicate", async () => {
	await x.say(app, `Regarding WebSockets: ${PROXY}`);
	const s = await thread("WebSockets");
	await x.settled(s, 2);
	assert.ok(JSON.stringify(of(PROXY, false).at(-1)!.context.messages).includes(WS));
	await x.settled(app, 6);
	await x.say(app, "Again WebSockets"); await x.settled(app, 7);
	assert.equal((await rows()).length, 2);
	assert.match(JSON.stringify(trace().at(-1)!.context.messages), /exists. Use send/);
});
it("isolation is enforced: words the person never typed are refused", async () => {
	await x.say(app, "Paraphrase this"); await x.settled(app, 8);
	assert.equal((await rows()).length, 2);
	assert.match(JSON.stringify(trace().at(-1)!.context.messages), /word for word/);
});
it("R-1.3 the person replies in a thread and returns to main", async () => {
	const s = await thread("Sourdough");
	await x.say(s, "How long to proof?");
	assert.equal((await x.settled(s, 2)).answers.at(-1)!.text, "Thread reply.");
	await x.say(app, "Back here"); await x.settled(app, 9);
});
it("R-1.6 two threads on different providers", async () => {
	const other = await testModelProvider(x.t, { workspace: x.pi, by: x.owner, name: "Provider B", script: ["Answer from provider B."] }, context);
	const s = await thread("Sourdough");
	await x.agent(s, (a, ctx) => (withTicks(a, "configure") as any).setModel({ conversation: "1", model: { provider: other, model: ids.model("faux-1"), thinking: "off" } }, ctx));
	// Pi Roam documents that a send right after a pick may still use the previous model.
	await new Promise((d) => setTimeout(d, 1500));
	await x.say(s, "On another model?");
	assert.equal((await x.settled(s, 3)).answers.at(-1)!.text, "Answer from provider B.");
	assert.equal((await x.state(await thread("WebSockets"))).answers.at(-1)!.text, "Thread reply.");
});
it("R-1.8 bring and share pass text across, and it shows in the chat", async () => {
	await x.say(app, "Bring the WebSockets answer here"); await x.settled(app, 10);
	assert.match(JSON.stringify(of(CANARY, true).at(-1)!.context.messages), /Newest answer in .{0,3}WebSockets.{0,12}Thread reply/);
	await x.say(app, "Tell the bread thread our launch date"); await x.settled(await thread("Sourdough"), 4);
	assert.match(JSON.stringify(of("Launch is 3 March", false).at(-1)!.context.messages), /Shared from the main chat/);
	await x.settled(app, 11);
});
it("R-1.10 a renamed thread still gets follow-ups, and an archived one comes back with its messages (merging is not built)", async () => {
	const s = await thread("WebSockets");
	await x.client(async (ctx) => (withTicks(await ctx.get(Workspace, { workspace: s }), "rename") as any).setName({ name: "Live updates" }, ctx));
	await x.say(app, "After rename: and SSE?"); await x.settled(s, 3); await x.settled(app, 12);
	assert.equal((await rows()).length, 2);
	const bread = await thread("Sourdough"), before = (await x.state(bread)).answers.length;
	await x.client(async (ctx) => (withTicks(await ctx.get(Workspace, { workspace: x.pi }), "move") as any).archiveWorkspace({ workspace: bread, archived: true }, ctx));
	await assert.rejects(x.state(bread));
	await x.client(async (ctx) => (withTicks(await ctx.get(Workspace, { workspace: x.pi }), "move") as any).archiveWorkspace({ workspace: bread, archived: false }, ctx));
	assert.equal((await x.state(bread)).answers.length, before, "messages lost");
});
it("R-1.9 the thread belongs to no project", async () => {
	const s = await thread("Sourdough");
	const info: any = await x.server(async (ctx) => until((await ctx.get(Workspace, { workspace: s })).info, () => true, ctx));
	assert.equal(info.parent, x.pi);
});
