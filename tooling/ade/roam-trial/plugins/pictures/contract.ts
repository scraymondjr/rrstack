// A picture and all its versions. People and agents only read it here: versions come in through the agent's tool.
import { arr, editor, EpochMs, method, obj, type Static, str, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { picturesPlugin } from "./plugin.ts";

/** `file` is the name of the bytes in the ADE's data folder, `entry` the activity log entry that gives the reason. */
export const Version = obj({ file: str(), title: str(), description: str(), why: str(), entry: str(), at: EpochMs });
export type Version = Static<typeof Version>;

export const PictureView = picturesPlugin.view("picture");
export const PictureKind = picturesPlugin.thing("picture", {
	version: 1,
	make: { atLeast: editor },
	/** The newest first. */
	state: { versions: arr(Version) },
	methods: { image: method(obj({ file: str() }), str()) },
	ticks: { read: { label: messages.message("tickRead"), gives: ["versions", "image"], atLeast: viewer } },
});
