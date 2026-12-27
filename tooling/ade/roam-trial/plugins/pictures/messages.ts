import { picturesPlugin } from "./plugin.ts";
export const messages = picturesPlugin.messages({
	en: { kindTitle: "Picture", view: "Picture", tickRead: "See", compare: "Side by side", single: "One at a time", cardAdded: "Added a picture", cardAdding: "Adding a picture", cardSteps: (count: number) => (count === 1 ? "added a picture" : `added ${count} pictures`), failed: "This picture can't be shown." },
});
