// The whole window: projects and their chats, the open project's page, and one of its chats beside it.
import { compareNames, type IdOf, PI_WORKSPACE, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type AppProps, ErrorLine, useAction, useLinks, useMessages, useSelection, useThing, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useChrome } from "@earendil-works/pi-roam/v1/web/chrome";
import { useEffect, useEffectEvent, useState } from "react";
import { PictureKind, type Version } from "../pictures/contract.ts";
import { Chat } from "./chat.tsx";
import { type Page, PageKind, Pages, Pictures, Project } from "./contract.ts";
import { messages } from "./messages.ts";
import styles from "./project.module.css";

const CHILDREN = ["children"] as const;
type Row = { readonly workspace: WorkspaceId; readonly name: string };
/** The places right in `workspace`, by name: its projects, or everything else in it (its chats). */
function useRows(workspace: WorkspaceId, isProjects: boolean): readonly Row[] {
	const hold = useWorkspace(workspace, CHILDREN);
	if (hold.kind !== "ready") return [];
	return [...hold.held.data.children.rows].filter((row) => (row.kind === Project.name) === isProjects).sort(compareNames);
}

export function ProjectScreen({ root, path }: AppProps) {
	useChrome(false);
	const last = path.at(-1);
	return root === null || last === undefined ? null : <Open pi={path[0]!.workspace} project={root} name={path.find((row) => row.workspace === root)?.name ?? ""} at={last.workspace} />;
}

function Open({ pi, project, name, at }: { readonly pi: WorkspaceId; readonly project: WorkspaceId; readonly name: string; readonly at: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const projects = useRows(PI_WORKSPACE, true), chats = useRows(project, false);
	const pages = useSelection(Pages, { workspace: project });
	const page = pages.kind === "ready" ? pages.rows[0]?.row : undefined;
	const hold = useThing(PageKind, project, page as IdOf<typeof PageKind> | undefined, ["page"]);
	const [side, show] = useState<"page" | "chat">("page"); // only a phone shows one at a time
	const chat = chats.find(({ workspace }) => workspace === at) ?? chats.find((row) => row.name === name) ?? chats[0];
	const to = (workspace: WorkspaceId) => links.href({ kind: "workspace", workspace });
	const data = hold.kind === "ready" ? hold.held.data.page : undefined;
	return (
		<div className={styles.screen} data-ade-project={name} data-side={side}>
			<nav className={styles.nav} aria-label={t("projects")}>
				{projects.map((row) => (
					<div key={row.workspace}>
						<a href={to(row.workspace)} aria-current={row.workspace === project ? "page" : undefined}>{row.name}</a>
						{row.workspace === project && chats.filter((one) => one.name !== name).map((one) => (
							<a key={one.workspace} className={styles.sub} href={to(one.workspace)} aria-current={one.workspace === at ? "true" : undefined} onClick={() => show("chat")}>{one.name}</a>
						))}
					</div>
				))}
				<a className={styles.all} href={to(pi)}>{t("chats")}</a>
			</nav>
			<div className={styles.switch}>
				{(["page", "chat"] as const).map((one) => <button key={one} type="button" aria-pressed={side === one} data-ade-show={one} onClick={() => show(one)}>{t(one === "page" ? "showPage" : "showChat")}</button>)}
			</div>
			<article className={styles.page}>
				<h1>{name}</h1>
				{data !== undefined && <Body page={data} project={project} onChat={() => show("chat")} chatOf={(feature) => { const found = chats.find((row) => row.name === feature); return found && to(found.workspace); }} />}
				<ErrorLine text={hold.kind === "failed" ? hold.error : undefined} />
			</article>
			<aside className={styles.chat}>
				{chat === undefined ? <p className={styles.quiet}>{t("noChat")}</p> : (
					<>
						<header>
							<h2>{t("about", chat.name)}</h2>
							{data !== undefined && <p className={styles.quiet} data-ade-knows="">{`${t("knows")}: ${[t("knowsNext", data.next.length), t("knowsFeatures", data.features.length), t("knowsResearch", data.research.length)].join(", ")}`}</p>}
						</header>
						<Chat key={chat.workspace} workspace={chat.workspace} />
					</>
				)}
			</aside>
		</div>
	);
}

function Body({ page, project, chatOf, onChat }: { readonly onChat: () => void; readonly page: Page; readonly project: WorkspaceId; readonly chatOf: (feature: string) => string | undefined }) {
	const { t } = useMessages(messages);
	const pictures = useSelection(Pictures, { workspace: project });
	const newest = pictures.kind === "ready" ? pictures.rows[0] : undefined;
	return (
		<>
			<p className={styles.quiet}>{page.goal}</p>
			<div className={styles.split}>
				{newest === undefined ? <p className={styles.quiet}>{t("noDesign")}</p> : <Design workspace={newest.parent} thing={newest.row as ThingId} />}
				<section>
					<h2>{t("next")}</h2>
					<ol>{page.next.map((step) => <li key={step}>{step}</li>)}</ol>
				</section>
			</div>
			<div className={styles.split}>
				<section>
					<h2>{t("features")}</h2>
					<table>
						<thead><tr><th>{t("feature")}</th><th>{t("stands")}</th><th>{t("changed")}</th></tr></thead>
						<tbody>
							{page.features.map(({ name, stands, waiting, changed }) => (
								<tr key={name}>
									<th scope="row">{chatOf(name) === undefined ? name : <a href={chatOf(name)} onClick={onChat}>{name}</a>}</th>
									<td className={waiting ? styles.waiting : undefined}>{stands}</td>
									<td className={styles.quiet}>{changed}</td>
								</tr>
							))}
						</tbody>
					</table>
				</section>
				<section>
					<h2>{t("research")}</h2>
					<dl>{page.research.map(({ title, finding }) => <div key={title}><dt>{title}</dt><dd className={styles.quiet}>{finding}</dd></div>)}</dl>
				</section>
			</div>
		</>
	);
}

/** The newest version of the project's newest picture. It changes by itself when an agent adds a version. */
function Design({ workspace, thing }: { readonly workspace: WorkspaceId; readonly thing: ThingId }) {
	const hold = useThing(PictureKind, workspace, thing as IdOf<typeof PictureKind>, ["versions"]);
	const version = hold.kind === "ready" ? hold.held.data.versions[0] : undefined;
	return hold.kind !== "ready" || version === undefined ? <div /> : <Drawn key={version.file} held={hold.held} version={version} />;
}
type Held = Extract<ReturnType<typeof useThing<typeof PictureKind, ["versions"]>>, { kind: "ready" }>["held"];
function Drawn({ held, version }: { readonly held: Held; readonly version: Version }) {
	const { t } = useMessages(messages);
	const action = useAction(held);
	const [src, setSrc] = useState<string>();
	const load = useEffectEvent(async (isGone: () => boolean) => {
		const answer = await action.overlap((ctx) => held.can.read!.image({ file: version.file }, ctx));
		if (answer.kind === "done" && !isGone()) setSrc(`data:image/png;base64,${answer.value}`);
	});
	useEffect(() => { let gone = false; void load(() => gone); return () => { gone = true; }; }, []);
	return (
		<figure data-ade-design={version.title}>
			{src !== undefined && <img src={src} alt={version.description} />}
			<figcaption className={styles.quiet}>{t("design", new Date(version.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }))}</figcaption>
			<ErrorLine text={action.error} />
		</figure>
	);
}
