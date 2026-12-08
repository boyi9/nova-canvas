import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const protoFile = path.resolve(here, "../../docs/prototype/components.html");
const outDir = path.resolve(here, "../../docs/prototype");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 2400 } });
await page.goto(`file:///${protoFile.replace(/\\/g, "/")}`);
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(outDir, "prototype-components.png"), fullPage: true });
await browser.close();
console.log("captured", path.join(outDir, "prototype-components.png"));
