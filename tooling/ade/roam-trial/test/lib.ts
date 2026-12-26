import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, idOf, type PiRoamPrincipal, type SessionId, sessionOf, ThingsList, until, uuidv7, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionControl, SessionDefaultsKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ids, type OpenedPage, openPage, owner as machineOwner, type PagePerson, TEST_MODEL_PROVIDER, type TestServer, testModelProvider, testServer, within } from "@earendil-works/pi-roam/v1/testing";

export { context };
export const DESKTOP = { width: 1280, height: 800, phone: false }, PHONE = { width: 390, height: 844, phone: true };
export const plugin = (name: string) => fileURLToPath(new URL(`../plugins/${name}`, import.meta.url));
export const TRACE = "/tmp/ade-trace.jsonl";
export const call = (tool: string, args: object) => `\u0001call ${tool} ${JSON.stringify(args)}`;
export type Seen = { t: number; pid: number; model: string; context: any };
export const trace = (): Seen[] => (existsSync(TRACE) ? readFileSync(TRACE, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
export const rules = (r: object[]) => writeFileSync("/tmp/ade-rules.json", JSON.stringify(r));

export class Trial {
	t!: TestServer; owner!: PagePerson; pi!: WorkspaceId; provider!: any;
	page?: OpenedPage;
	/** `isPage`: also opens the app in Chromium, signed in as the owner. */
	async start(plugins: string[], isPage = false) {
		rmSync(TRACE, { force: true });
		const all = [...plugins, TEST_MODEL_PROVIDER];
		if (isPage) {
			this.page = await openPage({ plugins: all, as: machineOwner, viewport: DESKTOP } as never, context);
			this.t = this.page.server; this.owner = this.page.as;
		} else {
			this.t = await testServer({ plugins: all }, context);
			this.owner = await machineOwner(this.t, context);
		}
		this.pi = await this.server(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
		this.provider = await testModelProvider(this.t, { workspace: this.pi, by: this.owner }, context);
		await this.server(async (ctx) => {
			const one = await ctx.get(OneThing, { kind: SessionDefaultsKind.name });
			const thing = (await until(one.thing, (id) => id !== "", within("defaults", ctx))) as never;
			await (await ctx.get(SessionDefaultsKind.contract, { workspace: this.pi, thing })).setFields!({ model: { provider: this.provider, model: ids.model("faux-1"), thinking: "off" } }, ctx);
		});
		return this;
	}
	server<T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) { return this.t.host.root(fn, context); }
	async client<T>(fn: (ctx: any) => Promise<T>): Promise<T> { return (await this.t.client(this.owner, context)).root(fn as never, context) as Promise<T>; }
	session(name: string): Promise<SessionId> {
		return this.server(async (ctx) => sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: this.pi, name, input: {}, by: { kind: "person", person: this.owner.person } }, ctx)).workspace));
	}
	async say(session: SessionId, text: string) {
		await this.client(async (ctx) => {
			const feed: any = await ctx.get(AgentConversation, { session, conversation: "1" as never });
			await (withTicks(feed, "send") as any).submit({ parts: [text], whenBusy: "steer", requestId: uuidv7() }, ctx);
		});
	}
	async state(session: SessionId): Promise<{ state: string; answers: { text: string }[] }> {
		return this.server(async (ctx) => (await (await ctx.get(SessionControl, { session })).answer({ entries: 60 }, ctx)) as never);
	}
	async settled(session: SessionId, n: number) {
		return eventually(`${n} answers in ${session}`, async () => { const s = await this.state(session); return s.state === "idle" && s.answers.length >= n && s; });
	}
	/** The session's agent thing, held as the owner. */
	async agent<T>(session: SessionId, fn: (agent: any, ctx: any) => Promise<T>): Promise<T> {
		return this.client(async (ctx) => {
			const list: any = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
			const { rows } = await until(list.list, (l: any) => l.rows.length > 0, ctx) as any;
			return fn(await ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, rows[0])! }), ctx);
		});
	}
	/** Takes a picture of the app once `ready` (an expression in the page) is true. */
	async shot(name: string, viewport: object, ready: string) {
		await this.page!.browser.size(viewport as never);
		await this.page!.browser.wait(ready);
		await new Promise((d) => setTimeout(d, 800)); // lets the layout and fades finish
		await this.page!.browser.screenshot(`/tmp/shots/${name}.png`);
	}
	close() { return (this.page ?? this.t).close(context); }
}
export async function eventually<T>(what: string, read: () => Promise<T | undefined | false>, tries = 200): Promise<T> {
	for (let i = 0; i < tries; i++) { const v = await read(); if (v) return v as T; await new Promise((d) => setTimeout(d, 100)); }
	throw new Error(`never: ${what}`);
}
