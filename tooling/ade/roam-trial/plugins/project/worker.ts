// Puts the project's page in front of every chat in the project, so a chat starts knowing it and never sees another project's.
import { contribute, defineFacet, withTicks } from "@earendil-works/pi-roam/v1";
import { againAll, againWhen, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { type Page, PageKind } from "./contract.ts";
import { projectPlugin } from "./plugin.ts";

const words = (page: Page) => [
	`This chat belongs to a project. Its goal: ${page.goal}`,
	`Next:\n${page.next.map((step, at) => `${at + 1}. ${step}`).join("\n")}`,
	`Features:\n${page.features.map(({ name, stands, changed }) => `- ${name}: ${stands} (changed ${changed})`).join("\n")}`,
	`Research:\n${page.research.map(({ title, finding }) => `- ${title}: ${finding}`).join("\n")}`,
].join("\n\n");

export default defineFacet((host) => {
	contribute(host, projectPlugin.id("knows"), (self) => {
		thingHarness(self, PageKind, (things) => {
			const [read] = things.flatMap((held) => withTicks(held.ref, "read") ?? []);
			if (read === undefined) return {};
			return {
				prompt: [{ key: "project", render: async () => words(read.page.value) }],
				again: againAll(againWhen([read.page], (page) => page)),
			};
		});
	});
});
