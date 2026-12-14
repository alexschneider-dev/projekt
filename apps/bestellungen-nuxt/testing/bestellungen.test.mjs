import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";


test("Bestellung anlegen, suchen und Kafka-Status prüfen", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  page.setDefaultTimeout(15000);
  const artikel = "TEST-" + Date.now();

  await page.goto("https://localhost/auftraege/");
  await page.getByLabel("Artikel", { exact: true }).fill(artikel);
  await page.getByRole("button", { name: "Bestellung anlegen" }).click();
  await page.getByRole("status").waitFor();
  await page.getByRole("searchbox").fill(artikel);
  const zeile = page.getByRole("row").filter({ hasText: artikel });
  await zeile.locator(".pill").filter({ hasText: "Verarbeitet" }).waitFor();
  assert.equal(await page.locator("tbody tr").count(), 1);

  await page.setViewportSize({
    width: 375,
    height: 812,
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
