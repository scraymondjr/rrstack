import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, GroupIcon, thingPage, workspacePage } from "@earendil-works/pi-roam/v1/web";
import { ProjectScreen } from "./app.tsx";
import { PageKind, Project, ProjectApp } from "./contract.ts";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	workspacePage(self, Project, { title: messages.message("project"), icon: GroupIcon });
	thingPage(self, PageKind, { title: messages.message("page"), icon: GroupIcon, views: [] });
	appView(self, { id: ProjectApp, title: messages.message("project"), icon: GroupIcon, component: ProjectScreen, chrome: "app" });
	self.contribute(Translations, messages.translations);
});
