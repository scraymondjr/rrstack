import { projectPlugin } from "./plugin.ts";
export const messages = projectPlugin.messages({
	en: {
		project: "Project", page: "Project page", tickRead: "See", tickEdit: "Change",
		projects: "Projects", chats: "All chats", design: (when: string) => `Current design, updated ${when}`, noDesign: "No design yet",
		next: "Next", features: "Features", feature: "Feature", stands: "Where it stands", changed: "Changed", research: "Research",
		about: (name: string) => `Chat about ${name}`, knows: "What this chat knows", noChat: "No chat yet",
		knowsNext: (count: number) => `${count} next step${count === 1 ? "" : "s"}`, knowsFeatures: (count: number) => `${count} feature${count === 1 ? "" : "s"}`, knowsResearch: (count: number) => `${count} research note${count === 1 ? "" : "s"}`,
		showPage: "Project", showChat: "Chat",
	},
});
