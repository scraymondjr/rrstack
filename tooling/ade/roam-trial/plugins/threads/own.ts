import { arr, bool, method, obj, oneOf, opt, PersonId, Server, SessionId, str } from "@earendil-works/pi-roam/v1";
import { threadsPlugin } from "./plugin.ts";

/** One call of the `topics` tool. `quote` is the person's own words, checked by the worker against their message. */
export const Call = obj({
	action: oneOf("open", "send", "bring", "share"),
	name: str({ min: 1, max: 80 }),
	quote: str({ min: 1, max: 100_000 }),
	context: opt(str({ min: 1, max: 100_000 })),
});

export const Desk = threadsPlugin.remote("desk", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ session: SessionId }),
	state: { isThread: bool(), threads: arr(str()) },
	methods: {
		act: method(obj({ call: str(), args: Call, person: PersonId, personName: str() }), str()),
	},
});
