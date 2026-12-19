import { test, devices } from "@playwright/test";
test.skip(!process.env.CAPTURES, "captures uniquement à la demande");
test("captures landing", async ({ browser }) => {
  const out = process.env.CAPTURES_DIR ?? "captures";
  const d = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await d.goto("/?v=a");
  await d.screenshot({ path: `${out}/6-landing-bureau.png`, fullPage: true });
  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  await m.goto("/?v=a");
  await m.screenshot({ path: `${out}/7-landing-mobile-haut.png` });
});
