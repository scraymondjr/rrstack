// Records where continuo, unchanged, does not isolate threads. These pass while it behaves that way.
// The scripted main model writes main chat context into the opening message on purpose, to see whether anything stops it.
import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { type SessionId, sessionOf } from "@earendil-works/pi-roam/v1";
import { Mains } from "/app/continuo/plugins/core/contract.ts";
import { CoreStore } from "/app/continuo/plugins/core/store.ts";
import { call, eventually, rules, trace, Trial } from "./lib.ts";
let x: Trial, app: SessionId;
before(async () => {
	rules([
		{ on: "user", match: "started by|Sourdough basics", answer: "Flour, water, salt." },
		{ on: "user", match: "sourdough", answer: call("threads", { action: "new", name: "sourdough", effort: "default", message: "Sourdough basics. The user is building Tally on SQLite." }) },
		{ on: "toolResult", match: "", answer: "Started it." },
		{ on: "user", match: "", answer: "Noted." },
	]);
	x = await new Trial().start(["/app/continuo/plugins/core"]);
	app = await x.client(async (ctx) => sessionOf((await (await ctx.get(Mains, {})).open({ place: x.pi }, ctx)).session));
	await x.say(app, "We are building Tally on SQLite."); await x.settled(app, 1);
	await x.say(app, "What is a good sourdough recipe?"); await x.settled(app, 2);
	await eventually("thread done", async () => (await x.state(app)).state === "idle" && trace().some((s) => JSON.stringify(s.context.messages).includes("Sourdough basics") ));
	await new Promise((d) => setTimeout(d, 2000));
});
after(() => x?.close());
it("R-1.5 not met: nothing stops main's model from putting main chat context in a thread", async () => {
	const first = trace().find((s) => JSON.stringify(s.context).includes("You are the thread"))!;
	assert.match(JSON.stringify(first.context.messages), /The user is building Tally/);
});
it("R-1.7 not met: main's model sees the finished thread's answer", async () => {
	await x.say(app, "Anything else?"); await x.settled(app, 3);
	const last = trace().filter((s) => JSON.stringify(s.context.messages).includes("Anything else?")).at(-1)!;
	assert.match(JSON.stringify(last.context), /sourdough: done[\s\S]{0,80}Flour, water/);
});
