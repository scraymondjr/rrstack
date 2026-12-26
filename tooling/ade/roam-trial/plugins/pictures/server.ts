// Keeps the bytes as files in the ADE's data folder, named by their own hash, so a new version never replaces an old one.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import {
	allow, arr, constant, defineFacet, deny, EpochMs, epochNow, eq, invalid, method, nul, obj, queries, query, SessionId, str, ThingId,
} from "@earendil-works/pi-roam/v1";
import { makeThing, ServerRuntime, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { PictureKind } from "./contract.ts";
import { Desk } from "./own.ts";
import { picturesPlugin } from "./plugin.ts";

const HOME = process.env.ADE_HOME ?? "/app/ade";
const FOLDER = join(HOME, "data", "pictures");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const columns = { file: str(), title: str(), description: str(), why: str(), entry: str(), at: EpochMs };
const Versions = picturesPlugin.table("versions", {
	version: 1,
	columns: { thing: ThingId, ...columns },
	key: ["thing", "at"],
});
const Names = picturesPlugin.table("names", { version: 1, columns: { session: SessionId, name: str(), thing: ThingId }, key: ["session", "name"] });
const Row = obj({ thing: ThingId, ...columns });
// privacy-allow: a method of the plugin API, not a hostname
const Store = picturesPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		versions: queries(Row, { of: obj({ thing: ThingId }) }),
		list: method(obj({ thing: ThingId }), arr(Row)),
		named: method(obj({ session: SessionId, name: str() }), arr(ThingId)),
		add: method(obj({ row: Row, session: SessionId, name: str() }), nul()),
	},
});

export default defineFacet((host) => {
	host.serve(Store, (_params, self) => {
		const versions = self.table(Versions), names = self.table(Names);
		const of = ({ thing }: { thing: ThingId }) => query(Versions).where((row) => eq(row.thing, thing)).orderBy((row) => row.at, "desc");
		return {
			versions: self.queries(versions, { map: (row) => row, reads: ["thing", "file", "title", "description", "why", "entry", "at"] }, { of }),
			list: (args, ctx) => self.tx(async (tx) => (await tx.page(versions, of(args), 1000)).items, ctx),
			named: (key, ctx) => self.tx(async (tx) => { const row = await tx.get(names, key); return row === undefined ? [] : [row.thing]; }, ctx),
			add: ({ row, session, name }, ctx) => self.tx(async (tx) => { tx.put(names, { session, name, thing: row.thing }); tx.put(versions, row); return null; }, ctx),
		};
	});
	thingServer(host, PictureKind, {
		implement: ({ thing, self }) => {
			const store = self.get(Store, {});
			const rows = self.liveQuery(store.versions.of, { thing }, { first: 1000 });
			const versions = self.derive([rows], ([now]) => now.rows.map(({ thing: _thing, ...version }) => version));
			return {
				versions: () => versions,
				image: async ({ file }, ctx) => {
					// Only a file of this picture: never a path from the caller.
					if (!(await store.list({ thing }, ctx)).some((row) => row.file === file)) throw invalid("args", "ade.pictures: no such version");
					return (await readFile(join(FOLDER, file))).toString("base64");
				},
			};
		},
	});
	host.serve(
		Desk,
		(_params, _principal, { session }, self) => {
			const runtime = self.registry(ServerRuntime);
			return {
				add: ({ name, png, ...about }, ctx) =>
					runtime.value.host.root(async (root) => {
						const bytes = Buffer.from(png, "base64");
						if (!bytes.subarray(0, 8).equals(PNG)) throw invalid("args", "ade.pictures: only PNG pictures");
						const file = `${createHash("sha256").update(bytes).digest("hex")}.png`;
						await mkdir(FOLDER, { recursive: true, mode: 0o700 });
						await writeFile(join(FOLDER, file), bytes, { mode: 0o600 });
						const { stdout } = await promisify(execFile)(process.execPath, [
							join(HOME, "log.mjs"), "add", "--actor=agent", `--what=Added picture: ${about.title}`, `--why=${about.why}`,
							`--session=${session}`, `--file=data/pictures/${file}`, "--json",
						]);
						const store = await root.get(Store, {});
						const [known] = await store.named({ session, name }, root);
						const thing = known ?? (await makeThing(await root.get(Things, {}), PictureKind, { workspace: session, name, input: {}, by: { kind: "plugin", plugin: picturesPlugin.name } } as never, root)).thing as ThingId;
						await store.add({ row: { thing, file, ...about, entry: JSON.parse(stdout).id, at: epochNow() }, session, name }, root);
						return { picture: thing, file, versions: (await store.list({ thing }, root)).length };
					}, ctx),
			};
		},
		{ admit: (_params, principal) => constant(principal.kind === "worker" ? allow({ session: principal.session }) : deny("ade.pictures: a session's worker only")) },
	);
});
