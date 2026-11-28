#!/usr/bin/env node
//
// Calc-U-1600 — makes the home page's two emulator pictures from the
// pinned Web frontend, so what they show is what the emulator shows.
//
//   node .site/pictures/make.js     (in 1600/; the repository root served
//                                    at http://localhost:8000; macOS: sips)
//
// Each preset here is offered to the frontend as if it were bundled (its
// files.json is extended in the browser, under presets/basic/ so that a
// program: file: finds the bundled listings). Nothing in calc/ changes.
// Writes assets/pc1600.png (the faceplate, 1200 px wide) and
// assets/lcd-listing.png (the display, at twice its CSS size).

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("../../tests/node_modules/playwright");

const DIR = path.join(__dirname, "..", "..");
const ORIGIN = process.env.SITE || "http://localhost:8000";

async function shoot(browser, preset) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 2 });
  await page.route("**/1600/calc/files.json", async (r) => {
    const j = await (await r.fetch()).json();
    j.presets.push("basic/site-picture.pc1600");
    await r.fulfill({ json: j });
  });
  await page.route("**/1600/calc/presets/basic/site-picture.pc1600",
    (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, preset), "utf8"), contentType: "text/plain" }));
  await page.goto(`${ORIGIN}/1600/play/?model=PC-1600&preset=basic/site-picture.pc1600`);
  const lcd = page.locator("[data-calcu=lcd]");
  await lcd.waitFor({ timeout: 20000 });
  // Settled: the display has not changed for a while.
  let previous = "", same = 0;
  for (let i = 0; i < 120 && same < 6; i++) {
    await page.waitForTimeout(300);
    const now = await lcd.evaluate((c) => c.toDataURL());
    same = now === previous ? same + 1 : 0;
    previous = now;
  }
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const faceplate = path.join(DIR, "assets", "pc1600.png");
  let page = await shoot(browser, "welcome.pc1600");
  await page.locator("[data-calcu=faceplate]").screenshot({ path: faceplate });
  execFileSync("sips", ["--resampleWidth", "1200", faceplate], { stdio: "ignore" });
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
  await browser.close();
  console.log("assets/pc1600.png, assets/lcd-listing.png");
})();
