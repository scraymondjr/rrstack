// The Pictures row of the trial, in the real app: images and not paths, at both widths, with every older version kept.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { idOf, type SessionId, ThingsList, until, withTicks } from "@earendil-works/pi-roam/v1";
import { PictureKind, type Version } from "../plugins/pictures/contract.ts";
import { call, context, DESKTOP, PHONE, plugin, rules, Trial } from "./lib.ts";

const ADD = [
	["diagram-1", "System diagram", "How Tally fits together", "Three boxes: home screen, habit list and SQLite, joined by arrows.", "First sketch of the parts"],
	["diagram-2", "System diagram", "How Tally fits together, with streaks", "The same three boxes plus a streak counter that reads the habit list and writes to SQLite.", "The streak counter is a new part"],
	["home-before", "Home screen", "Home screen before", "Three habits, each with a small checkbox.", "How it looked before the change"],
	["home-after", "Home screen", "Home screen after", "Three habits, each with a large checkbox and a streak.", "The checkbox was hard to tap"],
] as const;
let x: Trial, app: SessionId;
/** Every picture on the page, as the browser drew it. */
const drawn = () => x.page!.browser.evaluate<{ title: string; width: number; natural: number; left: number; right: number; top: number; src: string }[]>(
	`[...document.querySelectorAll("[data-ade-picture]")].map((f) => { const i = f.querySelector("img"), r = i?.getBoundingClientRect(); return { title: f.dataset.adePicture, width: r?.width ?? 0, natural: i?.naturalWidth ?? 0, left: r?.left, right: r?.right, top: r?.top, src: i?.src.slice(-60) }; })`,
);
const ready = (n: number, title = "") => `(() => { const f = [...document.querySelectorAll("[data-ade-picture]")]; return f.length === ${n} && f.every((e) => e.querySelector("img")?.naturalWidth > 0) && f.some((e) => e.dataset.adePicture.includes(${JSON.stringify(title)})); })()`;
async function thing(name: string) {
	return x.client(async (ctx) => {
		const list: any = await ctx.get(ThingsList, { workspace: app, kind: PictureKind.name, from: "" });
		const { rows } = (await until(list.list, (l: any) => l.rows.length === 2, ctx)) as any;
		return idOf(PictureKind, rows.find((r: any) => r.name === name))!;
	});
}
const go = async (name: string) => x.page!.open(`/at/w/${app}/t/${await thing(name)}`);

before(async () => {
	mkdirSync("/tmp/pics", { recursive: true });
	for (const [file] of ADD) {
		const page = fileURLToPath(new URL(`../fixtures/${file}.html`, import.meta.url));
		execFileSync(process.env.CHROMIUM_BIN!, ["--headless", "--no-sandbox", "--hide-scrollbars", `--screenshot=/tmp/pics/${file}.png`, "--window-size=720,360", `file://${page}`], { stdio: "ignore" });
	}
	rules([
		...ADD.map(([file, name, title, description, why]) => ({ on: "user", match: `add ${file}`, answer: call("picture_add", { path: `/tmp/pics/${file}.png`, name, title, description, why }) })),
		{ on: "toolResult", match: "", answer: "Here is the picture." },
	]);
	x = await new Trial().start([plugin("pictures")], true);
	app = await x.session("Tally app");
	for (const [at, [file]] of ADD.entries()) { await x.say(app, `add ${file}`); await x.settled(app, at + 1); }
});
after(() => x?.close());

it("a diagram shows as an image at computer and phone width", async () => {
	await go("System diagram");
	for (const [name, viewport] of [["computer", DESKTOP], ["phone", PHONE]] as const) {
		await x.shot(`pictures-diagram-${name}`, viewport, ready(1, "with streaks"));
		const [one] = await drawn();
		assert.equal(one!.natural, 720);
		assert.ok(one!.width > 250 && one!.left >= 0 && one!.right <= viewport.width, `${name}: ${JSON.stringify(one)}`);
	}
});
it("before and after show together at both widths", async () => {
	await go("Home screen");
	await x.shot("pictures-newest-computer", DESKTOP, ready(1, "after"));
	await x.page!.browser.click("[data-ade-compare]");
	for (const [name, viewport] of [["computer", DESKTOP], ["phone", PHONE]] as const) {
		await x.shot(`pictures-before-after-${name}`, viewport, ready(2, "before"));
		const both = await drawn();
		assert.deepEqual(both.map(({ title }) => title), ["Home screen before", "Home screen after"]);
		assert.notEqual(both[0]!.src, both[1]!.src);
		assert.ok(both.every(({ left, right, width }) => width > 250 && left >= 0 && right <= viewport.width), JSON.stringify(both));
		assert.equal(both[0]!.top === both[1]!.top, name === "computer", "beside each other on a computer, stacked on a phone");
	}
});
it("an older version opens, with its date, and fills the screen when pressed", async () => {
	await go("System diagram");
	await x.page!.browser.size(DESKTOP as never);
	await x.page!.browser.wait(ready(1, "with streaks"));
	const newest = (await drawn())[0]!.src;
	await x.page!.browser.click('[data-ade-version="1"]');
	await x.shot("pictures-older-version-computer", DESKTOP, `${ready(1)} && document.querySelector("[data-ade-picture]").dataset.adePicture === "How Tally fits together"`);
	assert.notEqual((await drawn())[0]!.src, newest);
	assert.match(await x.page!.browser.evaluate<string>(`document.querySelector("figcaption").innerText`), /20\d\d.*First sketch/s);
	await x.page!.browser.size(PHONE as never);
	await x.page!.browser.click("[data-ade-picture] button");
	await x.shot("pictures-full-screen-phone", PHONE, `document.querySelector("[data-ade-full] img")?.naturalWidth === 720`);
});
it("the chat shows each image, with nothing to open first", async () => {
	await x.page!.open(`/at/w/${app}`);
	await x.shot("pictures-chat-computer", DESKTOP, ready(4));
	assert.deepEqual((await drawn()).map(({ title }) => title), ADD.map(([, , title]) => title));
	await x.shot("pictures-chat-phone", PHONE, ready(4));
	assert.ok((await drawn()).every(({ left, right, width }) => width > 250 && left >= 0 && right <= PHONE.width));
});
it("each version has a log entry with its reason, and older ones survive a restart", async () => {
	const found = execFileSync(process.execPath, [`${process.env.ADE_HOME}/log.mjs`, "search", "Added picture"], { encoding: "utf8" });
	for (const [, , title, , why] of ADD) assert.ok(found.includes(`Added picture: ${title}\n  Why: ${why}`), found);
	const id = await thing("Home screen");
	await x.page!.browser.close();
	x.t = await x.t.restart(context); x.page = undefined;
	await x.client(async (ctx) => {
		const read: any = withTicks(await ctx.get(PictureKind.contract, { workspace: app, thing: id }), "read" as never);
		const versions = (await until(read.versions, (v: any) => v.length === 2, ctx)) as Version[];
		assert.equal(versions[1]!.title, "Home screen before");
		assert.ok(found.includes(versions[1]!.entry));
		assert.ok(Buffer.from(await read.image({ file: versions[1]!.file }, ctx), "base64").length > 1000);
		await assert.rejects(read.image({ file: "../../checklist.json" }, ctx), /no such version/);
	});
});
