import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = join(process.cwd(), "docs", "screens");
const states = ["loading", "empty", "error", "success"];
const widths = [375, 768, 1440];
const height = 874;

const screens = [
  { name: "chat", path: "/chat", states },
  { name: "connect", path: "/connect", states },
  { name: "deal", path: "/deal", states },
];

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 375, height } });

for (const screen of screens) {
  for (const state of screen.states) {
    for (const width of widths) {
      await page.setViewportSize({ width, height });
      await page.goto(`${baseUrl}${screen.path}?state=${state}&layout=responsive`, { waitUntil: "networkidle" });
      await page.addStyleTag({
        content:
          '[data-preview-control="role-switcher"]{display:none!important}*{animation:none!important;transition:none!important}',
      });
      await page.evaluate(() => {
        window.scrollTo(0, 0);
        window.dispatchEvent(new Event("resize"));
      });
      await page.waitForTimeout(150);

      const file = join(outputDir, `${screen.name}-${state}-${width}.png`);
      await page.screenshot({ path: file, fullPage: false });
      console.log(`saved ${file}`);
    }
  }
}

await browser.close();
