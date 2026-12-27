// Gives agents one tool. The model gets the image too, so it can check what it added.
import { readFile } from "node:fs/promises";
import { contribute, defineFacet, obj, str } from "@earendil-works/pi-roam/v1";
import { chord, defineExtension } from "@earendil-works/pi-roam/v1/worker";
import { defineTool, HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";
import { About, Added, Desk } from "./own.ts";
import { picturesPlugin } from "./plugin.ts";

const add = defineTool({
	name: "picture_add",
	description: "Shows the person a PNG and keeps it. Use the same `name` for a new version of a picture: older ones stay. `description` says what it shows, for someone who can't see it. `why` goes in the activity log.",
	direct: true,
	parameters: obj({ ...About, path: str() }),
	structuredOutputSchema: Added,
	execute: async ({ path, ...about }, _api, context) => {
		const png = (await readFile(path)).toString("base64");
		const added = await chord(async (ctx) => (await ctx.get(Desk, {})).add({ ...about, png }, ctx), context);
		return { output: [{ type: "text", text: JSON.stringify(added) }, { type: "image", data: png, mimeType: "image/png" }], structuredOutput: added };
	},
});

export default defineFacet((host) => {
	contribute(host, picturesPlugin.id("agent"), (self) => {
		self.contribute(HarnessPlugins, [defineExtension({ name: picturesPlugin.id("tools"), tools: [add] })]);
	});
});
