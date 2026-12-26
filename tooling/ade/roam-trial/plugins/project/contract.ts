// A project is a Pi Roam place that opens with the ADE's own app. Its page is one record, which its chats' agents hold too.
import { arr, bool, editor, method, obj, type Static, str, viewer } from "@earendil-works/pi-roam/v1";
import { PictureKind } from "../pictures/contract.ts";
import { messages } from "./messages.ts";
import { projectPlugin } from "./plugin.ts";

export const Page = obj({
	goal: str(),
	next: arr(str()),
	features: arr(obj({ name: str(), stands: str(), waiting: bool(), changed: str() })),
	research: arr(obj({ title: str(), finding: str() })),
});
export type Page = Static<typeof Page>;

export const ProjectApp = projectPlugin.app("app");
export const Project = projectPlugin.workspace("project", { leaf: false, make: { atLeast: editor, for: "people" }, input: obj({}) });
export const PageKind = projectPlugin.thing("page", {
	version: 1,
	make: { atLeast: editor },
	state: { page: Page },
	methods: { set: method(Page) },
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["page"], atLeast: viewer },
		edit: { label: messages.message("tickEdit"), for: "people", gives: ["read", "set"], atLeast: editor },
	},
	input: Page,
});
export const Pages = projectPlugin.selection("pages", { kinds: [PageKind], depth: "here", sort: [{ by: "madeAt", dir: "asc" }] });
/** Every picture added in any of the project's chats, the newest first. */
export const Pictures = projectPlugin.selection("pictures", { kinds: [PictureKind], depth: "everything", sort: [{ by: "madeAt", dir: "desc" }] });
