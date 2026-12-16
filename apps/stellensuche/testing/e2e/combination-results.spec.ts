import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { ROUTES } from "@/testing/support/routes";


test("Kombinierte Abrufe aktualisieren sich und bleiben nach Neuladen sichtbar", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount({ role: SUPER_ADMIN });
  const userId = account.id;
  await login(page.request, account.email);
  const scope = await database.jobGroup.create({
    data: {
      userId,
      title: "Ulm",
      isScope: true,
      template: "https://www.stepstone.de/jobs/in-ulm",
    },
  });
  const term = await database.jobGroup.create({
    data: {
      userId,
      title: "+TypeScript +Next.js",
      isScope: false,
    },
  });

  await page.goto(ROUTES.jobSearches);
  const combinations = page.getByRole("table", { name: "Letzte Abrufe der kombinierten Suche" });
  await expect(page.getByText("Einzelne Such-URLs")).toHaveCount(0);
  await expect(combinations).toContainText("Noch keine Abrufe gespeichert");

  const lastRequestUrl = "https://www.stepstone.de/jobs/%2Btypescript-%2Bnextjs/in-ulm?radius=100&q=%2BTypeScript+%2BNext.js&orderByField=date&page=1";
  const lastFetchedAt = new Date("2026-12-15T12:15:00Z");
  await database.jobCombinationResult.create({
    data: {
      userId,
      scopeId: scope.id,
      termId: term.id,
      lastFetchedAt,
      lastRequestUrl,
      lastScannedCount: 25,
      lastResultCount: 48,
      lastMainCount: 8,
      lastRegionalCount: 2,
      lastSemanticCount: 37,
      lastScannedPages: 1,
      lastTotalPages: 2,
      lastScanComplete: false,
    },
  });
  await database.jobImportState.update({
    where: { userId },
    data: { finishedAt: new Date() },
  });

  await expect(combinations).toContainText("25 von 48 Treffern erfasst");
  await expect(combinations.getByRole("link", { name: lastRequestUrl })).toHaveAttribute("href", lastRequestUrl);
  await expect(combinations).toContainText("Ulm");
  await expect(combinations).toContainText("+TypeScript +Next.js");
  await expect(combinations).toContainText("1 von 2 Seiten erfasst");
  await expect(combinations).toContainText("Unvollständig");
  await expect(combinations.locator("time")).toHaveAttribute("datetime", lastFetchedAt.toISOString());
  await expect(combinations.locator("time")).toContainText("13:15");
  await expect(combinations).toContainText("Main 8 · Regional 2 · Semantic 37 · Unbekannt 1");
  await page.reload();
  await expect(combinations).toContainText("Main 8 · Regional 2 · Semantic 37 · Unbekannt 1");
  await expect(combinations).toContainText("25 von 48 Treffern erfasst");
});
