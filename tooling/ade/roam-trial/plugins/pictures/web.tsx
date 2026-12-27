// A picture's page: the newest version, every older one a press away, or an older one beside the newest.
import { Button, ImageViewer, type ImageViewerItem, Stack, Text } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { type ItemCall, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { BuildIcon, ErrorLine, type ThingViewProps, thingPage, useAction, useMessages, useSheet, useThing } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";
import { PictureKind, PictureView, type Version } from "./contract.ts";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	thingPage(self, PictureKind, {
		title: messages.message("kindTitle"),
		icon: BuildIcon,
		views: [{ id: PictureView, title: messages.message("view"), area: "main", component: PictureScreen, read: ["versions"] }],
	});
	// Pi Roam folds a tool's image away behind "1 step", so the picture gets a row of its own in the chat.
	toolCard(self, "picture_add", {
		describe: () => ({ kind: "tool", verb: messages.message("cardAdded") }),
		running: () => ({ kind: "tool", verb: messages.message("cardAdding") }),
		summary: (count) => ({ message: messages.message("cardSteps", count), count }),
		standalone: true,
		item: InChat,
	});
	self.contribute(Translations, messages.translations);
});

/** The version a call added, from the call's answer. */
function InChat({ call }: { readonly call: ItemCall }) {
	const added = addedOf(call.output);
	const hold = useThing(PictureKind, call.session, added?.picture as never, ["versions"]);
	if (hold.kind !== "ready") return null;
	const version = hold.held.data.versions.find(({ file }) => file === added?.file);
	return version === undefined ? null : <Shown held={hold.held} version={version} />;
}

function addedOf(output: string | undefined): { picture: string; file: string } | undefined {
	try {
		return JSON.parse(output ?? "");
	} catch {
		return undefined; // still running, or refused
	}
}

type Props = ThingViewProps<typeof PictureKind, ["versions"]>;
const dateOf = (version: Version) => new Date(version.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function PictureScreen({ held }: Props) {
	const { versions } = held.data;
	const { t } = useMessages(messages);
	const [chosen, choose] = useState<number>();
	const [beside, setBeside] = useState(false);
	const newest = versions[0];
	if (newest === undefined) return null;
	const shown = versions.find(({ at }) => at === chosen) ?? newest;
	const older = shown === newest ? versions[1] : shown;
	const pictures = beside && older !== undefined ? [older, newest] : [shown];
	return (
		<Stack gap="medium" style={{ padding: 16, overflow: "auto", blockSize: "100%" }}>
			<div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
				{pictures.map((version) => <Shown key={version.at} held={held} version={version} />)}
			</div>
			<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
				{versions.length > 1 && (
					<Button data-ade-compare onClick={() => setBeside(!beside)}>{t(beside ? "single" : "compare")}</Button>
				)}
				{versions.map((version, at) => (
					<Button key={version.at} hierarchy="tertiary" aria-pressed={version === shown} data-ade-version={versions.length - at} onClick={() => choose(version.at)}>
						{`${versions.length - at}. ${dateOf(version)}`}
					</Button>
				))}
			</div>
		</Stack>
	);
}

/** One version: the image, which opens full screen, its title and date, and why it was made. */
function Shown({ held, version }: { held: Props["held"]; version: Version }) {
	const action = useAction(held);
	const { t } = useMessages(messages);
	const [picture, setPicture] = useState<ImageViewerItem & { width: number; height: number }>();
	const [failed, setFailed] = useState(false);
	const [handle] = useState(() => ImageViewer.createHandle<ImageViewerItem>());
	const sheet = useSheet();
	const load = useEffectEvent(async (isGone: () => boolean) => {
		const answer = await action.overlap((ctx) => held.can.read!.image({ file: version.file }, ctx));
		if (answer.kind !== "done") return;
		const src = `data:image/png;base64,${answer.value}`;
		const size = new Image();
		size.src = src;
		try {
			await size.decode();
		} catch {
			return setFailed(true);
		}
		if (!isGone()) setPicture({ src, alt: version.description, width: size.naturalWidth, height: size.naturalHeight });
	});
	useEffect(() => {
		let gone = false;
		void load(() => gone);
		return () => { gone = true; };
	}, []);
	return (
		<figure data-ade-picture={version.title} style={{ flex: "1 1 300px", minInlineSize: 0, margin: 0 }}>
			<Text>{version.title}</Text>
			{picture !== undefined && (
				<ImageViewer.Trigger handle={handle} index={0} pictures={[picture]} style={{ display: "block", inlineSize: "100%", padding: 0, border: 0, background: "none", cursor: "zoom-in" }}>
					<img src={picture.src} alt={version.description} style={{ maxInlineSize: "100%", maxBlockSize: "60vh", display: "block" }} />
				</ImageViewer.Trigger>
			)}
			<figcaption><Text>{`${dateOf(version)}. ${version.why}`}</Text></figcaption>
			<ErrorLine text={failed ? t("failed") : action.error} />
			<ImageViewer.Root handle={handle} open={sheet.isOpen("full")} onOpenChange={(open) => (open ? sheet.open("full") : sheet.close())}>
				<ImageViewer.Popup data-ade-full="" label={() => version.title} zoom={{}}><ImageViewer.Picture /><ImageViewer.Close /></ImageViewer.Popup>
			</ImageViewer.Root>
		</figure>
	);
}
