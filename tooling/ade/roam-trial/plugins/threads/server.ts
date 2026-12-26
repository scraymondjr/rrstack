// Opens a plain Pi Roam session per topic and passes the person's words on. Nothing here reports back to the main chat.
import {
	allow, arr, constant, type Ctx, defineFacet, deny, eq, invalid, method, nul, obj, PersonId, type PiRoamPrincipal,
	queries, query, SessionId, type Static, sessionOf, str, until, Workspace, WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { makeWorkspace, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { Call, Desk } from "./own.ts";
import { threadsPlugin } from "./plugin.ts";

const Row = obj({ session: SessionId, main: SessionId, name: str(), person: PersonId });
const Rows = threadsPlugin.table("threads", {
	version: 1,
	columns: { session: SessionId, main: SessionId, name: str(), person: PersonId },
	key: ["session"],
	indexes: { by_main: ["main", "name"] },
});
// privacy-allow: a method of the plugin API, not a hostname
export const Store = threadsPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		rows: queries(Row, { of: obj({ session: SessionId }), under: obj({ main: SessionId }) }),
		list: method(obj({ main: SessionId }), arr(Row)),
		add: method(Row, nul()),
	},
});
type Root = Ctx<PiRoamPrincipal>;

async function live(session: SessionId, root: Root): Promise<{ name: string; parent: WorkspaceId | null } | undefined> {
	try {
		return await until((await root.get(Workspace, { workspace: session })).info, () => true, root);
	} catch {
		return undefined; // archived or gone
	}
}

const turns = new Map<string, Promise<unknown>>();
async function act(
	{ main, call, args, person, personName }: { main: SessionId; call: string; args: Static<typeof Call>; person: PersonId; personName: string },
	root: Root,
): Promise<string> {
	const store = await root.get(Store, {});
	// Names as they are now, so a rename by the person holds here too.
	const known = (await Promise.all((await store.list({ main }, root)).map(async (row) => ({ row, now: await live(row.session, root) }))))
		.flatMap(({ row, now }) => (now === undefined ? [] : [{ session: row.session, name: now.name }]));
	const found = known.find(({ name }) => name.toLowerCase() === args.name.toLowerCase());
	const names = known.map(({ name }) => name).join(", ") || "none";
	const say = async (session: SessionId, text: string) =>
		(await root.get(SessionControl, { session })).send(
			{ text, author: { kind: "person", person, name: personName }, requestId: `topic:${main}:${call}`, whenBusy: "followUp" },
			root,
		);
	if (args.action === "open") {
		if (found !== undefined) throw invalid("args", `A thread "${found.name}" exists. Use send for it.`);
		const { workspace } = await makeWorkspace(
			await root.get(Things, {}),
			SessionWorkspace,
			{ workspace: await (await root.get(Things, {})).pi({}, root), name: args.name, input: { shared: false }, by: { kind: "person", person } },
			root,
		);
		const session = sessionOf(workspace);
		await store.add({ session, main, name: args.name, person }, root);
		await say(session, args.quote);
		return `Opened "${args.name}". The person reads and answers it there. Open threads: ${names === "none" ? "" : `${names}, `}${args.name}`;
	}
	if (found === undefined) throw invalid("args", `No thread "${args.name}". Open threads: ${names}`);
	if (args.action === "send") {
		await say(found.session, args.quote);
		return `Sent to "${found.name}".`;
	}
	if (args.action === "share") {
		if (args.context === undefined) throw invalid("args", "share needs context: the text to share");
		await say(found.session, `${args.quote}\n\nShared from the main chat:\n${args.context}`);
		return `Shared with "${found.name}":\n${args.context}`;
	}
	const { answers } = await (await root.get(SessionControl, { session: found.session })).answer({ entries: 20 }, root) as unknown as { answers: { text: string }[] };
	return `Newest answer in "${found.name}":\n${answers.at(-1)?.text ?? "(none yet)"}`;
}

export default defineFacet((host) => {
	host.serve(Store, (_params, self) => {
		const rows = self.table(Rows);
		return {
			rows: self.queries(rows, { map: (row) => row, reads: ["session", "main", "name", "person"] }, {
				of: ({ session }: { session: SessionId }) => query(Rows).where((row) => eq(row.session, session)),
				under: ({ main }: { main: SessionId }) => query(Rows).where((row) => eq(row.main, main)),
			}),
			list: ({ main }, ctx) => self.tx(async (tx) => (await tx.page(rows, query(Rows).where((row) => eq(row.main, main)), 1000)).items, ctx),
			add: (row, ctx) => self.tx(async (tx) => { tx.put(rows, row); return null; }, ctx),
		};
	});
	host.serve(
		Desk,
		(_params, _principal, { session }, self) => {
			const store = self.get(Store, {});
			const runtime = self.registry(ServerRuntime);
			const own = self.liveQuery(store.rows.of, { session }, { first: 1 });
			const under = self.liveQuery(store.rows.under, { main: session }, { first: 1000 });
			return {
				isThread: self.derive([own], ([{ rows }]) => rows.length > 0),
				threads: self.derive([under], ([{ rows }]) => rows.map(({ name }) => name)),
				act: (input, ctx) => {
					const turn = (turns.get(session) ?? Promise.resolve()).then(() =>
						runtime.value.host.root((root) => act({ ...input, main: session }, root), ctx),
					);
					turns.set(session, turn.catch(() => undefined));
					return turn;
				},
			};
		},
		{
			admit: (_params, principal) =>
				constant(principal.kind === "worker" ? allow({ session: principal.session }) : deny("ade.threads: a session's worker only")),
		},
	);
});
