// One of the ADE's own screens, the project page, drawn by a plugin in the real app. Made-up projects, scripted answers.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { after, before, it } from "node:test";
import { type SessionId, sessionOf, type ThingId, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type Page, PageKind, Project } from "../plugins/project/contract.ts";
import { PICTURES, REPAIR, TALLY } from "./projects.ts";
import { call, context, DESKTOP, PHONE, plugin, rules, trace, TRACE, Trial } from "./lib.ts";

let x: Trial, repair: WorkspaceId, tally: WorkspaceId, page: ThingId, desk: SessionId, dispatch: SessionId, other: SessionId;
const by = () => ({ kind: "person" as const, person: x.owner.person });
async function project(name: string, input: Page): Promise<[WorkspaceId, ThingId]> {
	return x.server(async (ctx) => {
		const things = await ctx.get(Things, {});
		const { workspace } = await makeWorkspace(things, Project, { workspace: x.pi, name, input: {}, by: by() }, ctx);
		return [workspace, (await makeThing(things, PageKind, { workspace, name, input, by: by() }, ctx)).thing as ThingId];
	});
}
const chat = (workspace: WorkspaceId, name: string) => x.server(async (ctx) => sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace, name, input: {}, by: by() }, ctx)).workspace));
const has = (text: string) => `document.body.innerText.includes(${JSON.stringify(text)})`;
const design = (title: string) => `document.querySelector("[data-ade-design]")?.dataset.adeDesign === ${JSON.stringify(title)} && document.querySelector("[data-ade-design] img")?.naturalWidth === 760`;
const wide = () => x.page!.browser.evaluate<number>("document.documentElement.scrollWidth");

before(async () => {
	mkdirSync("/tmp/pics", { recursive: true });
	for (const { file } of PICTURES) execFileSync(process.env.CHROMIUM_BIN!, ["--headless", "--no-sandbox", "--hide-scrollbars", `--screenshot=/tmp/pics/${file}.png`, "--window-size=760,430", `file:///app/fixtures/${file}.html`], { stdio: "ignore" });
	rules([
		...PICTURES.map(({ file, ...about }) => ({ on: "user", match: `draw ${file}`, answer: call("picture_add", { path: `/tmp/pics/${file}.png`, ...about }) })),
		{ on: "toolResult", match: "", answer: "The new design is on the project page." },
		{ on: "user", match: "riskiest", answer: "Whether vendors answer texts from a number they do not know. Two landlords trying it for a week would show it." },
		{ on: "user", match: "", answer: "Noted." },
	]);
	x = await new Trial().start([plugin("pictures"), plugin("project")], true);
	[repair, page] = await project("Repair Desk", REPAIR);
	[tally] = await project("Tally", TALLY);
	desk = await chat(repair, "Repair Desk"); dispatch = await chat(repair, "Vendor dispatch"); other = await chat(tally, "Tally");
	await x.say(dispatch, "draw repair-1"); await x.settled(dispatch, 1);
});
after(() => x?.close());

it("the page shows the design, next steps, features and research, with a working chat beside it", async () => {
	await x.page!.open(`/at/w/${repair}`);
	await x.page!.browser.size(DESKTOP as never);
	await x.page!.browser.wait(`${design("Vendor dispatch, first version")} && ${has("Chat about Repair Desk")}`);
	for (const text of [REPAIR.goal, ...REPAIR.next, ...REPAIR.features.map((f) => f.stands), ...REPAIR.research.map((r) => r.finding)]) assert.ok(await x.page!.browser.evaluate(has(text)), text);
	// Typed in the page, not sent around it.
	await x.page!.browser.wait(`document.querySelector("[data-composer-field]") !== null`);
	await x.page!.browser.type("[data-composer-field]", "What is the riskiest thing left?");
	await x.page!.browser.enter();
	await x.page!.browser.wait(has("Two landlords trying it for a week"));
});
it("a new design and a changed status appear without a reload", async () => {
	await x.page!.browser.evaluate("window.adeSame = true");
	await x.say(dispatch, "draw repair-2");
	await x.page!.browser.wait(design("Vendor dispatch, best match first"));
	await x.client(async (ctx) => { await (withTicks(await ctx.get(PageKind.contract, { workspace: repair, thing: page }), "edit" as never) as any).set({ ...REPAIR, features: REPAIR.features.map((f) => (f.name === "Tenant updates" ? { ...f, stands: "Being built", changed: "Today" } : f)) }, ctx); });
	await x.page!.browser.wait(has("Being built"));
	assert.equal(await x.page!.browser.evaluate("window.adeSame"), true);
	await x.shot("project-computer", DESKTOP, has("Being built"));
	assert.ok(await wide() <= DESKTOP.width);
});
it("each chat starts knowing its own project and no other", async () => {
	rmSync(TRACE, { force: true });
	await x.say(desk, "hello"); await x.settled(desk, 2);
	const mine = JSON.stringify(trace().at(-1)!.context);
	assert.ok(mine.includes("Interviews with 5 landlords") && mine.includes("Being built"), "the project's page, as it is now");
	assert.ok(!mine.includes("Streaks"));
	await x.say(other, "hello"); await x.settled(other, 1);
	const theirs = JSON.stringify(trace().at(-1)!.context);
	assert.ok(theirs.includes("Streaks") && !theirs.includes("landlord"));
});
it("a feature opens its own chat, and another project its own page", async () => {
	await x.page!.browser.click(`article table a[href*="${dispatch}"]`);
	await x.page!.browser.wait(has("Chat about Vendor dispatch"));
	assert.ok(await x.page!.browser.evaluate(has(REPAIR.goal)), "the page stays");
	await x.page!.browser.click(`nav a[href*="${tally}"]`);
	await x.shot("project-empty-computer", DESKTOP, `${has(TALLY.goal)} && ${has("No design yet")}`);
});
it("fits a phone, one side at a time", async () => {
	await x.page!.open(`/at/w/${repair}`);
	await x.shot("project-phone", PHONE, design("Vendor dispatch, best match first"));
	assert.ok(await wide() <= PHONE.width);
	await x.page!.browser.click(`article table a[href*="${dispatch}"]`);
	await x.page!.browser.wait(`${has("Chat about Vendor dispatch")} && document.querySelector("[data-side]").dataset.side === "chat"`);
	await x.page!.browser.click(`nav a[href*="${repair}"]`);
	await x.shot("project-chat-phone", PHONE, `${has("Two landlords trying it for a week")} && document.querySelector("[data-composer-field]")?.getBoundingClientRect().bottom <= innerHeight`);
	assert.ok(await wide() <= PHONE.width);
});
