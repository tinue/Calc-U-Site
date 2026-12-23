#!/usr/bin/env node
//
// Calc-U-1600 — makes the home page's emulator pictures from the
// pinned Web frontend, so what they show is what the emulator shows.
//
//   node .site/pictures/make.js     (in 1600/; the repository root served
//                                    at http://localhost:8000; macOS: sips)
//
// Each preset here is offered to the frontend as if it were bundled (its
// files.json is extended in the browser, under presets/pc1600/basic/ so that a
// program: file: finds the bundled listings). Nothing in calc/ changes.
// Writes assets/pc1600.png (the faceplate, 1200 px wide),
// assets/lcd-listing.png (the display, at twice its CSS size) and
// assets/models/<model>.png (each model after its start, 560 px wide).

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("../../tests/node_modules/playwright");

const { MODELS } = require("../pages.js");

const DIR = path.join(__dirname, "..", "..");
const ORIGIN = process.env.SITE || "http://localhost:8000";

// Settled: the display has not changed for a while.
async function settled(page) {
  const lcd = page.locator("[data-calcu=lcd]");
  await lcd.waitFor({ timeout: 20000 });
  let previous = "", same = 0;
  for (let i = 0; i < 120 && same < 6; i++) {
    await page.waitForTimeout(300);
    const now = await lcd.evaluate((c) => c.toDataURL());
    same = now === previous ? same + 1 : 0;
    previous = now;
  }
}

async function shootFaceplate(page, file, width) {
  await page.locator("[data-calcu=faceplate]").screenshot({ path: file });
  execFileSync("sips", ["--resampleWidth", String(width), file], { stdio: "ignore" });
}

async function shoot(browser, preset) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 2 });
  await page.route("**/1600/calc/files.json", async (r) => {
    const j = await (await r.fetch()).json();
    j.presets.push("pc1600/basic/site-picture.pc1600");
    await r.fulfill({ json: j });
  });
  await page.route("**/1600/calc/presets/pc1600/basic/site-picture.pc1600",
    (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, preset), "utf8"), contentType: "text/plain" }));
  await page.goto(`${ORIGIN}/1600/play/?model=PC-1600&preset=pc1600/basic/site-picture.pc1600`);
  await settled(page);
  return page;
}

(async () => {
  const browser = await chromium.launch();
  let page = await shoot(browser, "welcome.pc1600");
  await shootFaceplate(page, path.join(DIR, "assets", "pc1600.png"), 1200);
  page = await shoot(browser, "listing.pc1600");
  // In PRO mode the cursor blinks on the colon after the first line
  // number: shoot in the phase that shows it (the most dark pixels).
  const lcd = page.locator("[data-calcu=lcd]");
  const ink = () => lcd.evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 300) n++;
    return n;
  });
  let most = 0;
  for (let i = 0; i < 12; i++) { most = Math.max(most, await ink()); await page.waitForTimeout(150); }
  while (await ink() < most) await page.waitForTimeout(40);
  await lcd.screenshot({ path: path.join(DIR, "assets", "lcd-listing.png") });
  fs.mkdirSync(path.join(DIR, "assets", "models"), { recursive: true });
  await Promise.all(MODELS.map(async (model) => {
    const p = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
    await p.goto(`${ORIGIN}/1600/play/?model=${model}`);
    await settled(p);
    await shootFaceplate(p, path.join(DIR, "assets", "models", `${model}.png`), 560);
  }));
  await browser.close();
  console.log(`assets/pc1600.png, assets/lcd-listing.png, assets/models/ (${MODELS.length})`);
})();
