import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveSelections, thingServer, workspaceServer } from "@earendil-works/pi-roam/v1/server";
import { Page, PageKind, Pages, Pictures, Project, ProjectApp } from "./contract.ts";
import { projectPlugin } from "./plugin.ts";

const Text = projectPlugin.thingValue(PageKind, "text", { version: 1, schema: Page, empty: { goal: "", next: [], features: [], research: [] } });

export default defineFacet((host) => {
	serveSelections(host, [Pages, Pictures]);
	workspaceServer(host, Project, { making: async () => ({ opensWith: { kind: "app", app: ProjectApp } }) });
	thingServer(host, PageKind, {
		values: [Text],
		implement: ({ thing, self }) => {
			const text = Text.at(self, thing);
			return { page: () => text.value, set: (page, ctx) => text.update(() => page, ctx) };
		},
		making: async ({ thing, input }, ctx) => { await Text.start(thing, input, ctx); },
	});
});
