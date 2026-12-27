import { int, method, obj, Server, SessionId, str, ThingId } from "@earendil-works/pi-roam/v1";
import { picturesPlugin } from "./plugin.ts";

/** What the agent says about a picture. `name` stays the same for each new version. */
export const About = {
	name: str({ min: 1, max: 80 }),
	title: str({ min: 1, max: 200 }),
	description: str({ min: 1, max: 1000 }),
	why: str({ min: 1, max: 4000 }),
};
/** What an add answers: the picture, the file of its new version, and how many it has now. */
export const Added = obj({ picture: ThingId, file: str(), versions: int() });
export const Desk = picturesPlugin.remote("desk", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ session: SessionId }),
	methods: { add: method(obj({ ...About, png: str() }), Added) },
});
