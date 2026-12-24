// Phone-width stills and one short GIF for a pull request.
// Copy this file into the product repo, edit the walk, then from that repo root:
//   PR=123 BASE_URL=http://127.0.0.1:3000 node phone-capture.mjs
// Local or preview only. Seeded test data only.
// Commit the png and gif files. Do not commit this script, the webm, or the palette.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const pr = process.env.PR ?? "";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
if (!/^[1-9][0-9]*$/.test(pr)) {
  console.error("Set PR to the pull request number.");
  process.exit(1);
}

const out = join("docs", "pr", pr);
const videoDir = join(out, ".video");
mkdirSync(videoDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  recordVideo: { dir: videoDir, size: { width: 390, height: 844 } },
});
const page = await context.newPage();

// Replace this walk with the main screens and one key flow. Keep it under ~15s.
await page.goto(base);
await page.screenshot({ path: join(out, "home.png") });

const video = page.video();
await page.close();
await context.close();
await browser.close();
if (!video) {
  console.error("Video recording did not start.");
  process.exit(1);
}
const webm = await video.path();

const gif = join(out, "flow.gif");
const palette = join(out, ".palette.png");
const vf = "fps=8,scale=390:-1:flags=lanczos";
execFileSync("ffmpeg", ["-y", "-t", "15", "-i", webm, "-vf", `${vf},palettegen`, palette], {
  stdio: "inherit",
});
execFileSync(
  "ffmpeg",
  ["-y", "-t", "15", "-i", webm, "-i", palette, "-lavfi", `${vf}[x];[x][1:v]paletteuse`, gif],
  { stdio: "inherit" },
);
rmSync(palette, { force: true });
rmSync(videoDir, { recursive: true, force: true });

const bytes = statSync(gif).size;
if (bytes > 10 * 1024 * 1024) {
  rmSync(gif, { force: true });
  console.error(`GIF is ${bytes} bytes. Recapture a shorter flow or lower the frame rate.`);
  process.exit(1);
}
console.log(gif);
