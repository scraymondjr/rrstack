// Two made-up projects. The first is the one in the approved mockup.
import type { Page } from "../plugins/project/contract.ts";
export const REPAIR: Page = {
	goal: "Small landlords never lose a repair request.",
	next: ["You decide how repairs reach vendors", "Tenants get a text when a vendor is booked", "Two landlords try it for a week"],
	features: [
		{ name: "Request intake", stands: "Done", waiting: false, changed: "Dec 22" },
		{ name: "Vendor dispatch", stands: "Waiting on you", waiting: true, changed: "Today" },
		{ name: "Tenant updates", stands: "Designed, not built", waiting: false, changed: "Dec 24" },
		{ name: "Monthly report", stands: "Idea", waiting: false, changed: "Dec 19" },
	],
	research: [
		{ title: "Interviews with 5 landlords", finding: "Chasing vendors takes longer than the repair" },
		{ title: "How 6 other tools do it", finding: "None retry when a vendor doesn't answer" },
		{ title: "What texting costs", finding: "About $4 a month per landlord" },
	],
};
export const TALLY: Page = {
	goal: "Keep a habit without thinking about the app.",
	next: ["Reminders at a time you choose"],
	features: [{ name: "Streaks", stands: "Done", waiting: false, changed: "Today" }, { name: "Reminders", stands: "Being built", waiting: false, changed: "Today" }],
	research: [{ title: "Why people drop habit apps", finding: "Too many taps a day" }],
};
export const PICTURES = [
	{ file: "repair-1", name: "Vendor dispatch", title: "Vendor dispatch, first version", description: "A vendor list and an empty message form.", why: "First version" },
	{ file: "repair-2", name: "Vendor dispatch", title: "Vendor dispatch, best match first", description: "Three vendors ranked by who is free soonest, each with a send button.", why: "Landlords said writing the message was the slowest part" },
];
