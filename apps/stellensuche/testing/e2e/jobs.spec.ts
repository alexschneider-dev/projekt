import {
  test,
  expect,
  login,
  withImportLock,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { saveNewUrls } from "../../scripts/jobs/import.mjs";
import { randomUUID } from "node:crypto";


// Fachtests mit Netzwerk-Mocks dürfen nicht vom Service Worker umgangen werden.
test.use({ serviceWorkers: "block" });

test("Stellen sind geschützt und neue Links stehen zuerst", async ({
  page,
  database,
  createAccount,
}, testInfo) => {
  await page.goto(ROUTES.jobs);
  await expect(page).toHaveURL(new RegExp(ROUTES.login));
  await page.goto(ROUTES.jobSearches);
  await expect(page).toHaveURL(new RegExp(ROUTES.login));

  const account = await createAccount();
  await login(page.request, account.email);
  const marker = randomUUID();
  const older = `https://www.stepstone.de/stellenangebote--Alt-${marker}.html`;
  const newer = `https://www.stepstone.de/stellenangebote--Neu-${marker}.html`;
  const urls = [
    older,
    newer,
  ];
  await database.jobListing.createMany({
    data: [
      {
        userId: account.id,
        url: older,
        createdAt: new Date("2200-01-01T00:00:00Z"),
      },
      {
        userId: account.id,
        url: newer,
        createdAt: new Date("2201-01-02T00:00:00Z"),
      },
    ],
  });

  try {
    await page.goto(ROUTES.jobs);
    await expect(page.getByRole("heading", {
      name: "Stellen",
      exact: true,
    })).toBeVisible();
    const links = page.locator(`td a[href*="${marker}"]`);
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute("href", newer);
    await expect(links.nth(1)).toHaveAttribute("href", older);
    const row = page.getByRole("row").filter({ has: page.locator(`a[href="${newer}"]`) });
    await row.getByRole("combobox", { name: "Stellenstatus" }).selectOption("BEWORBEN");
    await expect(row.getByRole("combobox", { name: "Stellenstatus" })).toHaveValue("BEWORBEN");
    expect((await database.jobListing.findUniqueOrThrow({
      where: {
        userId_url: {
          userId: account.id,
          url: newer
        }
      }
    })).status).toBe("BEWORBEN");
    await page.reload();
    await expect(row.getByRole("combobox", { name: "Stellenstatus" })).toHaveValue("BEWORBEN");
    const filter = page.getByRole("combobox", {
      name: "Status",
      exact: true
    });
    await filter.selectOption("PENDING");
    await expect(page).toHaveURL(/status=PENDING/);
    await expect(row).toHaveCount(0);
    await filter.selectOption("BEWORBEN");
    await expect(page).toHaveURL(/status=BEWORBEN/);
    await expect(row).toBeVisible();
    await page.reload();
    await expect(filter).toHaveValue("BEWORBEN");
    await expect(row).toBeVisible();
    await page.goBack();
    await expect(filter).toHaveValue("PENDING");
    await expect(row).toHaveCount(0);
    await filter.selectOption("all");
    await expect(page).toHaveURL(ROUTES.jobs);
    await expect(row).toBeVisible();
    await row.getByRole("combobox", { name: "Stellenstatus" }).selectOption("PENDING");
    await expect(row.getByRole("combobox", { name: "Stellenstatus" })).toHaveValue("PENDING");
    await page.reload();
    await expect(row.getByRole("combobox", { name: "Stellenstatus" })).toHaveValue("PENDING");
    expect((await database.jobListing.findUniqueOrThrow({
      where: {
        userId_url: {
          userId: account.id,
          url: newer
        }
      }
    })).status).toBe("PENDING");
    await page.screenshot({ path: testInfo.outputPath("stellen.png") });
  } finally {
    await database.jobListing.deleteMany({ where: { url: { in: urls } } });
  }
});

test("Reguläre Konten können genau eine Kombination anlegen", async ({
  page,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  await page.goto(ROUTES.jobSearches);
  const scopeName = page.getByLabel("Name des Suchbereichs");
  const terms = page.getByLabel("Suchbegriffe", { exact: true });
  await expect(page.getByText("Letzte Abrufe", { exact: true })).toBeVisible();
  await expect(scopeName).toBeHidden();
  await expect(terms).toBeHidden();
  await page.getByText("Große Gruppen · Suchbereiche", { exact: true }).click();
  await expect(scopeName).toBeVisible();
  await expect(terms).toBeHidden();
  const template = page.getByLabel("StepStone-URL mit den gewünschten Filtern");
  const addScope = page.getByRole("button", { name: "Große Gruppe hinzufügen" });
  await page.getByLabel("Name des Suchbereichs").fill("Ulm");
  await template.fill("https://example.org/jobs/test");
  await addScope.click();
  await expect(page.getByText(ERROR_JOBS.INVALID_SEARCH_URL.message)).toBeVisible();
  await template.fill("https://www.stepstone.de/jobs/in-ulm");
  await addScope.click();
  await expect(addScope).toHaveCount(0);

  await page.getByText("Kleine Gruppen · Suchbegriffe", { exact: true }).click();
  await page.getByLabel("Suchbegriffe", { exact: true }).fill("Java");
  const addTerm = page.getByRole("button", { name: "Kleine Gruppe hinzufügen" });
  await addTerm.click();
  await expect(page.getByText(/= 1 Kombination/)).toBeVisible();
  await expect(addTerm).toHaveCount(0);
  await page.getByRole("button", { name: "Java" }).click();
  await expect(page.getByText(/= 0 Kombinationen/)).toBeVisible();
  await page.reload();
  await page.getByText("Kleine Gruppen · Suchbegriffe", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Java" })).toHaveAttribute("aria-pressed", "false");
  await expect(addTerm).toHaveCount(0);
  await expect(page.getByText("Kleine Gruppen aus CSV")).toHaveCount(0);
});

test("Tabellenpagination bleibt nach Neuladen und Browser-Zurück erhalten", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  const marker = randomUUID();
  const urls = Array.from({ length: 101 }, (_, index) => `https://example.test/jobs/${marker}/${index}`);
  await database.jobListing.createMany({
    data: urls.map((url) => ({
      url,
      userId: account.id,
    }))
  });

  try {
    await page.goto(`${ROUTES.jobs}?quelle=test`);
    await expect(page.locator("tbody tr")).toHaveCount(100);
    await page.getByRole("link", {
      name: "Seite 2",
      exact: true
    }).click();
    await expect(page).toHaveURL(/quelle=test&page=2/);
    await expect(page.getByText(/Seite 2 von/)).toBeVisible();
    await expect(page.getByRole("link", {
      name: "Seite 2",
      exact: true
    })).toHaveAttribute("aria-current", "page");
    await page.reload();
    await expect(page.getByText(/Seite 2 von/)).toBeVisible();
    await expect(page.getByRole("link", {
      name: "Seite 2",
      exact: true
    })).toHaveAttribute("aria-current", "page");
    await page.goBack();
    await expect(page).toHaveURL(`${ROUTES.jobs}?quelle=test`);
    await expect(page.getByText(/Seite 1 von/)).toBeVisible();
    await expect(page.getByText(/Pending: [\d.]+/)).toBeVisible();
    await page.getByRole("link", {
      name: "Weiter",
      exact: true
    }).click();
    await page.getByRole("combobox", {
      name: "Status",
      exact: true
    }).selectOption("PENDING");
    await expect(page).toHaveURL(`${ROUTES.jobs}?quelle=test&status=PENDING`);
    await expect(page.getByText(/Seite 1 von/)).toBeVisible();
    await expect(page.getByText(/Pending: [\d.]+/)).toBeVisible();
  } finally {
    await database.jobListing.deleteMany({ where: { url: { in: urls } } });
  }
});


test("API-Fehler erscheinen als schließbare Benachrichtigung", async ({
  page,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  await page.route(`**${ROUTES.jobGroupsApi}`, (route) => {
    if (route.request().method() !== "POST") return route.continue();

    return route.fulfill({
      status: ERROR_JOBS.SAVE_FAILED.status,
      contentType: "application/json",
      body: JSON.stringify({
        code: ERROR_JOBS.SAVE_FAILED.code,
        error: ERROR_JOBS.SAVE_FAILED.message,
      }),
    });
  });

  await page.goto(ROUTES.jobSearches);
  await page.getByText("Große Gruppen · Suchbereiche", { exact: true }).click();
  const input = page.getByLabel("StepStone-URL mit den gewünschten Filtern");
  const submit = page.getByRole("button", { name: "Große Gruppe hinzufügen" });
  await page.getByLabel("Name des Suchbereichs").fill("Testsuche");
  await input.fill("https://www.stepstone.de/jobs/typescript");
  await expect(input).toHaveValue("https://www.stepstone.de/jobs/typescript");
  const failureResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === ROUTES.jobGroupsApi && response.request().method() === "POST"
  );
  await submit.click();
  expect((await failureResponse).status()).toBe(ERROR_JOBS.SAVE_FAILED.status);

  const toast = page.locator('[role="alertdialog"]');
  await expect(toast).toBeVisible();
  await expect(toast).toContainText(ERROR_JOBS.SAVE_FAILED.message);
  await toast.getByLabel("Meldung schließen").click();
  await expect(toast).not.toBeVisible();
});

test("CSV-Upload setzt bekannte Links auf BEWORBEN und aktualisiert den Filter", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  const marker = randomUUID();
  const url = `https://www.stepstone.de/stellenangebote--${marker}-inline.html`;
  const job = await database.jobListing.create({
    data: {
      userId: account.id,
      url,
      createdAt: new Date("2400-01-01T00:00:00Z"),
    },
  });

  try {
    await page.goto(`${ROUTES.jobs}?status=PENDING`);
    await expect(page.getByRole("link", {
      name: url,
      exact: true
    })).toBeVisible();
    await expect(page.getByLabel("CSV-Datei")).toBeHidden();
    await page.getByText("Aktionen", { exact: true }).click();
    await page.getByText("Bewerbungen aus CSV übernehmen").click();
    await page.getByLabel("CSV-Datei").setInputFiles({
      name: "stellen.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(`URL\n${url}\nhttps://example.test/${marker}`),
    });
    await page.getByRole("button", { name: "CSV abgleichen" }).click();
    await expect(page.getByText(/1 neu als beworben gespeichert · 0 bereits beworben · 1 nicht gefunden/)).toBeVisible();
    await expect(page.getByRole("link", {
      name: url,
      exact: true
    })).toHaveCount(0);
    expect((await database.jobListing.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("BEWORBEN");
    await page.getByRole("combobox", {
      name: "Status",
      exact: true
    }).selectOption("BEWORBEN");
    const row = page.getByRole("row").filter({ has: page.locator(`a[href="${url}"]`) });
    await expect(row.getByRole("combobox", { name: "Stellenstatus" })).toHaveValue("BEWORBEN");
  } finally {
    await database.jobListing.delete({ where: { id: job.id } });
  }
});

test("Manueller Suchlauf zeigt Anforderung, Fortschritt und Abschluss", async ({
  page,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  let requests = 0;
  let state = {
    id: 1,
    requested: false,
    running: false,
    requestedAt: null as string | null,
    startedAt: null as string | null,
    finishedAt: null as string | null,
    succeeded: null as boolean | null,
    inserted: 0,
  };
  await page.route(`**${ROUTES.jobsImportApi}`, async (route) => {
    if (route.request().method() === "POST") {
      requests += 1;
      state = {
        ...state,
        requested: true,
        requestedAt: new Date().toISOString(),
      };
      await route.fulfill({ json: { requested: true } });
    } else {
      await route.fulfill({ json: state });
    }
  });
  await page.goto(ROUTES.jobSearches);
  await page.getByRole("button", { name: "Alle Suchgruppen jetzt durchsuchen" }).click();
  await expect(page.getByRole("button", { name: "Suche angefordert …" })).toBeDisabled();
  expect(requests).toBe(1);
  state = {
    ...state,
    requested: false,
    running: true,
    startedAt: new Date().toISOString(),
  };
  await expect(page.getByRole("button", { name: "Suche läuft …" })).toBeDisabled();
  state = {
    ...state,
    running: false,
    succeeded: true,
    finishedAt: new Date().toISOString(),
    inserted: 2,
  };
  await expect(page.getByText("Letzter Durchlauf abgeschlossen: 2 neue Stellen.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Alle Suchgruppen jetzt durchsuchen" })).toBeEnabled();
});

test("Laufende Hauptsuche stoppen und den bestätigten Stopp anzeigen", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await database.jobImportState.update({
    where: { userId: account.id },
    data: { running: true },
  });
  await login(page.request, account.email);
  await page.goto(ROUTES.jobSearches);
  await withImportLock(database, async () => {
    await page.getByRole("button", {
      name: "Suche stoppen",
      exact: true
    }).click();
    await expect(page.getByRole("button", { name: "Wird gestoppt …" })).toBeDisabled();
    // Der deaktivierte Button erscheint bereits während der noch laufenden HTTP-Anfrage.
    await expect.poll(async () => {
      const state = await database.jobImportState.findUniqueOrThrow({ where: { userId: account.id } });

      return state.stopRequested;
    }).toBe(true);
  });
  await database.jobImportState.update({
    where: { userId: account.id },
    data: {
      running: false,
      stopRequested: false,
      stopped: true,
      succeeded: false,
      finishedAt: new Date(),
      inserted: 3,
    },
  });
  await expect(page.getByText("Suche gestoppt. 3 neue Stellen wurden bis dahin gespeichert.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Alle Suchgruppen jetzt durchsuchen" })).toBeEnabled();
  await page.reload();
  await expect(page.getByText("Suche gestoppt. 3 neue Stellen wurden bis dahin gespeichert.")).toBeVisible();
});

test("Veröffentlichung filtern und getrennt sortieren, Altbestand ohne Datum erhalten", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  const marker = randomUUID();
  const data = [
    null,
    48,
    1,
  ].map((hours) => ({
    userId: account.id,
    url: `https://www.stepstone.de/stellenangebote--${marker}--${hours}.html`,
    publishedAt: hours === null ? null : new Date(Date.now() - hours * 3600000),
    validThrough: hours === null ? null : new Date(Date.now() + 86400000),
  }));
  await database.jobListing.createMany({ data });

  await page.goto(ROUTES.jobs);
  const links = page.locator(`td a[href*="${marker}"]`);
  await expect(links).toHaveCount(3);
  const dates = page.locator("td time");
  await expect(dates).toHaveCount(2);
  await expect(dates.first()).toHaveText(/^\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}$/);
  await expect(page.getByText(/Veröffentlicht am/)).toHaveCount(0);
  await expect(page.getByText(/Gültig bis/)).toHaveCount(0);

  const sort = page.getByRole("combobox", { name: "Sortierung" });
  await expect(sort).toHaveValue("");
  await sort.selectOption("newest");
  await expect(page).toHaveURL(/sort=newest/);
  await expect(links.first()).toHaveAttribute("href", data[2]!.url);
  await sort.selectOption("oldest");
  await expect(links.first()).toHaveAttribute("href", data[1]!.url);
  await expect(links.last()).toHaveAttribute("href", data[0]!.url);
  await page.getByLabel("Veröffentlicht", { exact: true }).selectOption("1");
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute("href", data[2]!.url);
  await page.reload();
  await expect(links).toHaveCount(1);
  await expect(sort).toHaveValue("oldest");
  await sort.selectOption("");
  await expect(page).not.toHaveURL(/sort=/);
  await expect(links).toHaveCount(1);
});

test("Kombinierte Gruppen aktivieren, Sortierung speichern und nach Bereich filtern", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount({ role: SUPER_ADMIN });
  await login(page.request, account.email);
  await page.goto(ROUTES.jobSearches);
  await page.getByText("Große Gruppen · Suchbereiche", { exact: true }).click();
  await page.getByLabel("Name des Suchbereichs").fill("Ulm");
  await page.getByLabel("StepStone-URL mit den gewünschten Filtern").fill("https://www.stepstone.de/jobs/in-ulm?radius=100");
  await page.getByRole("button", { name: "Große Gruppe hinzufügen" }).click();
  const region = page.getByRole("button", { name: "Ulm" });
  await expect(region).toBeVisible();
  await page.getByText("Kleine Gruppen · Suchbegriffe", { exact: true }).click();
  await page.getByLabel("Suchbegriffe", { exact: true }).fill("Java Spring");
  await page.getByRole("button", { name: "Kleine Gruppe hinzufügen" }).click();
  const term = page.getByRole("button", { name: "Java Spring" });
  await expect(term).toBeVisible();
  for (const toggle of [
    term,
    region,
  ]) {
    await toggle.click();
    await expect(page.getByText(/= 0 Kombinationen/)).toBeVisible();
    await toggle.click();
    await expect(page.getByText(/= 1 Kombination/)).toBeVisible();
  }
  await page.getByRole("button", { name: "Neueste zuerst · Ein" }).click();
  await expect(page.getByRole("button", { name: "Neueste zuerst · Aus" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Neueste zuerst · Aus" })).toBeVisible();

  const userId = account.id;
  const scope = await database.jobGroup.findFirstOrThrow({
    where: {
      userId,
      isScope: true,
    },
  });
  const state = await database.jobGroup.create({
    data: {
      userId,
      title: "Baden-Württemberg",
      template: "https://www.stepstone.de/jobs/test?fre=38687",
      isScope: true,
    },
  });
  const base = "https://www.stepstone.de/stellenangebote--";
  const ulm = base + "Ulm--101-inline.html";
  const stuttgart = base + "Stuttgart--102-inline.html";
  const berlin = base + "Berlin--103-inline.html";
  await database.jobListing.createMany({
    data: [
      ulm,
      stuttgart,
      berlin,
    ].map(url => ({
      userId,
      url,
      trackScopes: false,
    })),
  });

  // Die Suche in Ulm findet dieselbe Anzeige unter einem geänderten Titel.
  const dates = new Map([[
    ulm,
    { publishedAt: new Date() },
  ]]);
  await saveNewUrls(database, [
    ulm,
    stuttgart,
  ], userId, dates, state.id);
  const renamed = base + "Neuer-Titel-Ulm--101-inline.html";
  await saveNewUrls(database, [renamed], userId, undefined, scope.id);
  await saveNewUrls(database, [renamed], userId, undefined, scope.id);

  await page.goto(ROUTES.jobs);
  const links = page.locator(`td a[href^="${base}"]`);
  const filter = page.getByRole("combobox", { name: "Große Gruppe" });
  await expect(links).toHaveCount(3);
  await filter.selectOption({ label: "Baden-Württemberg" });
  await expect(links).toHaveCount(2);
  await expect(page.locator(`td a[href="${berlin}"]`)).toHaveCount(0);
  await filter.selectOption({ label: "Ulm" });
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute("href", ulm);
  await page.reload();
  await expect(filter).toHaveValue(String(scope.id));
  await expect(links).toHaveCount(1);

  await filter.selectOption({ label: "Baden-Württemberg" });
  await expect(links).toHaveCount(2);
  await page.getByLabel("Veröffentlicht", { exact: true }).selectOption("1");
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute("href", ulm);
  await expect(filter).toHaveValue(String(state.id));
});

test("CSV aus StepStone Suchgruppen importiert nur kleine Gruppen und behält die Auswahl", async ({
  page,
  createAccount,
}) => {
  const account = await createAccount({ role: SUPER_ADMIN });
  await login(page.request, account.email);
  await page.goto(ROUTES.jobSearches);
  const csv = [
    "Aktiv,Gemeinsame Einstellung,StepStone-Parameter",
    "TRUE,Neueste zuerst,orderByField=date",
    "Aktiv,Große Gruppen · Name,StepStone-URL mit Filtern · zum Kopieren",
    "TRUE,Testregion,https://www.stepstone.de/jobs/in-ulm",
    "Aktiv,Kleine Gruppen · Suchbegriffe,Anzahl aktiver Suchbereiche",
    "TRUE,+Java +Spring,4",
    "FALSE,+Python +FastAPI,0",
    "TRUE,+java +spring,4",
  ].join("\r\n");
  await expect(page.getByLabel("CSV-Datei")).toBeHidden();
  await page.getByText("Kleine Gruppen · Suchbegriffe", { exact: true }).click();
  await page.getByText("Kleine Gruppen aus CSV").click();
  await page.getByLabel("CSV-Datei").setInputFiles({
    name: "StepStone Suchgruppen.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  const submit = page.getByRole("button", { name: "Kleine Gruppen importieren" });
  await submit.click();
  await expect(page.getByText(/2 neu erstellt · 0 bereits vorhanden · 1 doppelte/)).toBeVisible();
  await expect(page.getByRole("button", { name: "+Java +Spring" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "+Python +FastAPI" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Testregion" })).toHaveCount(0);
  await submit.click();
  await expect(page.getByText(/0 neu erstellt · 2 bereits vorhanden/)).toBeVisible();
});

test("Beim Neuladen bleiben Filter und Stellenliste an ihrer Position", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  const userId = account.id;
  const url = `https://www.stepstone.de/stellenangebote--${randomUUID()}.html`;
  await database.jobListing.create({
    data: {
      userId,
      url,
    },
  });
  await database.jobAvailability.create({
    data: {
      userId,
      nextAllowedAt: new Date(Date.now() + 3600000),
      jobIds: [],
      total: 1,
      processed: 1,
      active: false,
    },
  });

  await page.goto(`${ROUTES.jobs}?status=PENDING`);
  const filter = page.getByRole("combobox", {
    name: "Status",
    exact: true,
  });
  const table = page.getByRole("table", { name: "Gespeicherte Stellen" });
  const positions = async () => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return [
      await filter.evaluate(element => element.getBoundingClientRect().top),
      await table.evaluate(element => element.getBoundingClientRect().top),
    ];
  };

  await expect(table).toContainText(url);
  await expect(filter).toHaveValue("PENDING");
  const ready = await positions();

  // Ohne Client-JavaScript muss schon die erste HTML-Antwort alle Zeilen enthalten.
  await page.route("**/*.js*", route => route.abort());
  await page.reload();
  await expect(page.getByText("Pending: 1", { exact: true })).toBeVisible();
  const lastCheck = page.getByText(/Letzte Prüfung · 1 von 1/);
  await expect(lastCheck).toBeHidden();
  await expect(table).toContainText(url);
  await expect(filter).toHaveValue("PENDING");
  expect(await positions()).toEqual(ready);

  await page.getByText("Aktionen", { exact: true }).click();
  await expect(lastCheck).toBeVisible();
});

test("Passende Stellen lassen sich markieren und nach dem Neuladen filtern", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(page.request, account.email);
  const url = "https://example.test/passend";
  await database.jobListing.createMany({
    data: [
      {
        userId: account.id,
        url,
      },
      {
        userId: account.id,
        url: "https://example.test/andere",
        status: "NICHT_PASSEND",
      },
    ],
  });

  await page.goto(ROUTES.jobs);
  const row = page.getByRole("row").filter({ hasText: url });
  const status = row.getByRole("combobox", { name: "Stellenstatus" });
  await status.selectOption({ label: "Passend" });
  await expect(status).toHaveValue("PASSEND");

  const filter = page.getByRole("combobox", {
    name: "Status",
    exact: true,
  });
  await filter.selectOption({ label: "Passend" });
  await expect(page).toHaveURL(/status=PASSEND/);
  await page.reload();
  await expect(filter).toHaveValue("PASSEND");
  await expect(status).toHaveValue("PASSEND");
  await expect(page.locator("td a")).toHaveCount(1);
});
