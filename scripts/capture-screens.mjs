import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = join(process.cwd(), "docs", "screens");
const states = ["loading", "empty", "error", "success"];
const widths = [375, 768, 1440];

const screens = [
  { name: "chat", path: "/chat", states },
  { name: "connect", path: "/connect", states },
  { name: "deal", path: "/deal", states },
];

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });

for (const screen of screens) {
  for (const state of screen.states) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(`${baseUrl}${screen.path}?state=${state}`, { waitUntil: "networkidle" });
      await page.addStyleTag({
        content: "*{animation:none!important;transition:none!important}",
      });

      const height = await page.evaluate(() => document.body.scrollHeight);
      await page.setViewportSize({ width, height: Math.max(height, 812) });
      await page.waitForTimeout(150);

      const file = join(outputDir, `${screen.name}-${state}-${width}.png`);
      await page.screenshot({ path: file });
      console.log(`saved ${file}`);
    }
  }
}

await browser.close();
