// Pictures of the topic threads in the real app, on a computer and a phone. The answers are scripted.
import { it } from "node:test";
import { Store } from "../plugins/threads/server.ts";
import { call, DESKTOP, PHONE, plugin, rules, Trial } from "./lib.ts";

const WS = "How do WebSockets differ from server-sent events?", BREAD = "what is a good sourdough recipe?";
it("topic threads in the app", async () => {
	const open = (name: string, quote: string) => call("topics", { action: "open", name, quote });
	rules([
		{ on: "user", main: true, match: "WebSockets", answer: open("WebSockets", WS) },
		{ on: "user", main: true, match: "sourdough", answer: open("Sourdough", BREAD) },
		{ on: "toolResult", main: true, match: "Sourdough", answer: "The streak counter will sit beside each habit's name. The sourdough question has its own thread." },
		{ on: "toolResult", main: true, match: "", answer: "Opened a thread for WebSockets." },
		{ on: "user", main: true, match: "", answer: "Got it: Tally, a habit tracker on SQLite." },
		{ on: "user", main: false, match: "WebSockets", answer: "WebSockets carry messages both ways over one connection. Server-sent events only go from the server to the browser." },
		{ on: "user", main: false, match: "", answer: "Start with 500 g flour, 350 g water, 100 g starter and 10 g salt." },
	]);
	const x = await new Trial().start([plugin("threads")], true);
	try {
		const app = await x.session("Tally app");
		await x.say(app, "We are building Tally, a habit tracker on SQLite."); await x.settled(app, 1);
		await x.say(app, WS); await x.settled(app, 2);
		await x.say(app, `Add a streak counter. Also, ${BREAD}`); await x.settled(app, 3);
		const bread = (await x.server(async (ctx) => (await ctx.get(Store, {})).list({ main: app }, ctx))).find((r) => r.name === "Sourdough")!.session;
		await x.settled(bread, 1);
		await x.page!.open(`/at/w/${app}`);
		await x.shot("threads-main-computer", DESKTOP, `document.body.innerText.includes("has its own thread")`);
		await x.shot("threads-main-phone", PHONE, `document.body.innerText.includes("has its own thread")`);
		await x.page!.open(`/at/w/${bread}`);
		await x.shot("threads-side-topic-computer", DESKTOP, `document.body.innerText.includes("500 g flour")`);
	} finally { await x.close(); }
});
