// Pi Roam's own chat, placed in our screen: the same parts its built-in session view is made of.
import { sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { MainConversationOf, type MainConversationTold, NOT_TOLD } from "@earendil-works/pi-roam/v1/web/sessions";
import { AttachDrop, SessionComposer, type SessionComposerHandle, Transcript, TranscriptDock } from "@earendil-works/pi-roam/v1/web/transcript";
import { useRef, useState } from "react";
import styles from "./project.module.css";

export function Chat({ workspace }: { readonly workspace: WorkspaceId }) {
	const session = sessionOf(workspace);
	const composer = useRef<SessionComposerHandle>(null);
	const [{ main }, setTold] = useState<MainConversationTold>(NOT_TOLD);
	const feed = useHeld(AgentConversation, main === undefined ? undefined : { session, conversation: main }, []);
	const writes = feed.kind === "ready" && feed.held.can.send !== undefined;
	return (
		<AttachDrop to={composer}>
			<div className={styles.talk}>
				<MainConversationOf onTold={setTold} session={session} />
				<Transcript conversation={main} session={session} />
				<TranscriptDock>{writes && main !== undefined ? <SessionComposer conversation={main} key={main} ref={composer} session={session} /> : null}</TranscriptDock>
			</div>
		</AttachDrop>
	);
}
