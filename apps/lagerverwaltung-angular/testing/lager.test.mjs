import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseEnv } from "node:util";
import { chromium } from "playwright";


test("Anmeldung, Zugang, Bestand und Buchungshistorie", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  page.setDefaultTimeout(15000);
  const datei = new URL("../../lagerverwaltung/.env.local", import.meta.url);
  const { LAGER_API_PASSWORT } = parseEnv(readFileSync(datei, "utf8"));
  const artikel = "TEST-" + Date.now();

  await page.goto("https://localhost/lager/");
  await page.getByLabel("Passwort").fill(LAGER_API_PASSWORT);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.getByLabel("Artikelnummer").fill(artikel);
  await page.getByRole("button", { name: "Buchung speichern" }).click();
  await page.getByRole("status").waitFor();
  await page.getByLabel("Artikel suchen").fill(artikel);
  await page.getByRole("row").filter({ hasText: artikel }).getByText("Niedrig").waitFor();

  await page.getByRole("link", { name: "Buchungen" }).click();
  await page.getByRole("row").filter({ hasText: artikel }).getByText("Verarbeitet").waitFor();
  await page.setViewportSize({
    width: 375,
    height: 812,
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.getByLabel("Passwort").waitFor();
});
