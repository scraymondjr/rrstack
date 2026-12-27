import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { it } from "node:test";
import { call, plugin, rules, trace, Trial } from "./lib.ts";
it("Records: a Pi Roam agent and an outside agent write and search one log", async () => {
	const outside = (...a: string[]) => execFileSync(process.execPath, ["/app/ade/log.mjs", ...a], { encoding: "utf8" });
	outside("add", "--actor=agent", "--name=outside", "--what=Outside agent chose SQLite", "--why=One file");
	rules([
		{ on: "user", match: "record", answer: call("activity_add", { what: "Roam agent added streaks", why: "Asked in the main chat" }) },
		{ on: "user", match: "search", answer: call("activity_search", { words: "SQLite", actor: "agent", from: "2026-01-01" }) },
		{ on: "toolResult", match: "", answer: "Done." },
	]);
	const x = await new Trial().start([plugin("log")]);
	try {
		const s = await x.session("Tally app");
		await x.say(s, "record it"); await x.settled(s, 1);
		await x.say(s, "search it"); await x.settled(s, 2);
		assert.match(JSON.stringify(trace().at(-1)!.context.messages.at(-1)), /Outside agent chose SQLite/);
		assert.match(outside("search", "streaks"), /Roam agent added streaks[\s\S]*Links: session/);
	} finally { await x.close(); }
});
