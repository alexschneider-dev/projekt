import assert from "node:assert/strict";
import test from "node:test";
import { parseSearchPage } from "../scripts/jobs/parser.mjs";
import { nextScheduledRun } from "../scripts/jobs/schedule.mjs";
import { jobErrorLog } from "../scripts/jobs/errors/log.mjs";
import { JOB_ERRORS } from "../scripts/jobs/errors/index.mjs";
import {
  importJobs,
  fetchPage,
  retryDelay,
  saveNewUrls,
} from "../scripts/jobs/import.mjs";


function fixture(page, total, ids) {
  const data = JSON.stringify({
    searchResultsDisplayedPageNumber: page,
    searchResultsTotalJobCount: total,
    ssaResultsPerPage: 25,
  }).replaceAll('"', "&#34;");
  const links = ids.map((id) => (
    `<a href="/stellenangebote--Test--${id}-inline.html?rltr=test&amp;tracking=1" data-at="job-item-title">Stelle</a>`
  )).join("");
  return `<div data-results="${data}">${links}</div>`;
}

test("Seitenzahl aufrunden, Links bereinigen und Duplikate entfernen", () => {
  const result = parseSearchPage(fixture(2, 55, [
    123,
    123,
  ]), 2);
  assert.equal(result.totalPages, 3);
  assert.deepEqual(result.urls, ["https://www.stepstone.de/stellenangebote--Test--123-inline.html"]);
});

test("Fehlerprotokoll zeigt Netzwerkursache und Kontext ohne sensible Meldungen", () => {
  const cause = Object.assign(new Error("postgres://user:geheim@host/db"), { code: "ECONNRESET" });
  const error = new TypeError("fetch failed", { cause });
  const log = jobErrorLog(error, {
    searchId: 7,
    page: 2,
    phase: "Suchseite abrufen",
  });
  const parsed = JSON.parse(log);
  assert.equal(parsed.searchId, 7);
  assert.equal(parsed.page, 2);
  assert.equal(parsed.causes[1].code, "ECONNRESET");
  assert.ok(!log.includes("geheim"));
  assert.equal(JSON.parse(jobErrorLog({
    name: "PrismaClientInitializationError",
    errorCode: "P1001",
  })).causes[0].code, "P1001");
});

test("HTTP-Weiterleitungen werden mit Status protokollierbar abgelehnt", async (context) => {
  const mockedFetch = context.mock.method(globalThis, "fetch", async (_url, options) => {
    assert.equal(options.redirect, "manual");
    return new Response(null, { status: 302 });
  });
  const result = fetchPage(new URL("https://example.test/jobs"), async () => { });
  const rejection = assert.rejects(result, (error) => {
    assert.equal(error.message, JOB_ERRORS.redirect);
    assert.equal(JSON.parse(jobErrorLog(error)).httpStatus, 302);
    return true;
  });
  await rejection;
  assert.equal(mockedFetch.mock.callCount(), 1);
});

test("Leere Suche zulassen, unlesbare Antworten und falsche Seiten ablehnen", () => {
  assert.equal(parseSearchPage(fixture(1, 0, []), 1).urls.length, 0);
  assert.throws(() => parseSearchPage("<html>Zugriff gesperrt</html>", 1));
  assert.throws(() => parseSearchPage(fixture(1, 55, [123]), 2));
  assert.throws(() => parseSearchPage(fixture(1, 55, []), 1));
});

function groups(...titles) {
  return [
    {
      id: 1,
      title: "Testbereich",
      template: "https://www.stepstone.de/jobs/test",
      isScope: true,
      active: true,
    },
    ...titles.map((title, index) => ({
      id: index + 7,
      title,
      isScope: false,
      active: true,
    })),
  ];
}

function databaseStub() {
  return {
    $queryRaw: async () => [],
    user: { findUniqueOrThrow: async () => ({ role: "SUPER_ADMIN" }) },
    jobImportState: {
      findUnique: async () => null,
      update: async () => ({}),
      upsert: async () => ({}),
      findUniqueOrThrow: async () => ({ stopRequested: false }),
    },
    jobListingMatch: { createMany: async () => ({ count: 1 }) },
    jobGroup: { findMany: async () => groups("test") },
    jobCombinationResult: { upsert: async () => ({}) },
    jobListing: {
      findMany: async () => [],
      createManyAndReturn: async ({ data }) => data.map(({ url }, id) => ({ id, url })),
    },
  };
}

test("Vorhandene Links bleiben unverändert; nur neue Links einfügen", async () => {
  let inserted;
  const database = databaseStub();
  database.jobListing.findMany = async () => [{ url: "bekannt" }];
  database.jobListing.createManyAndReturn = async (options) => {
    inserted = options;
    return [{ id: 1 }];
  };
  assert.equal(await saveNewUrls(database, [
    "bekannt",
    "neu",
    "neu",
  ], "test-customer"), 1);
  assert.deepEqual(inserted, {
    select: { id: true, url: true },
    data: [{
      url: "neu",
      userId: "test-customer",
    }],
    skipDuplicates: true,
  });
});

test("Suchzeit gilt in Berlin und startet nach Ablauf erst am nächsten Tag", () => {
  assert.equal(nextScheduledRun("10:00", new Date("2026-11-17T08:00:00Z")).toISOString(), "2026-11-17T09:00:00.000Z");
  assert.equal(nextScheduledRun("10:00", new Date("2026-11-17T09:00:00Z")).toISOString(), "2026-11-18T09:00:00.000Z");
  assert.equal(nextScheduledRun("10:00", new Date("2026-07-17T07:00:00Z")).toISOString(), "2026-07-17T08:00:00.000Z");
});

test("Sommerzeit überspringt fehlende Uhrzeit und Winterzeit führt nicht doppelt aus", () => {
  assert.equal(nextScheduledRun("02:30", new Date("2026-03-28T12:00:00Z")).toISOString(), "2026-03-29T01:00:00.000Z");
  assert.equal(nextScheduledRun("02:30", new Date("2026-10-24T12:00:00Z")).toISOString(), "2026-10-25T00:30:00.000Z");
  assert.equal(nextScheduledRun("02:30", new Date("2026-10-25T00:30:00Z"), true).toISOString(), "2026-10-26T01:30:00.000Z");
  assert.throws(() => nextScheduledRun("25:00"), { message: JOB_ERRORS.schedule });
});

test("Alle drei Seiten nacheinander importieren und Sperre freigeben", async () => {
  const pages = [];
  const queries = [];
  const lockClient = {
    async query(sql) {
      queries.push(sql);
      return { rows: [{ locked: true }] };
    },
  };
  const result = await importJobs(databaseStub(), lockClient, async (url) => {
    const page = Number(url.searchParams.get("page"));
    pages.push(page);
    return fixture(page, 55, [page]);
  }, "test-customer");
  assert.deepEqual(pages, [
    1,
    2,
    3,
  ]);
  assert.equal(result.inserted, 3);
  assert.match(queries.at(-1), /pg_advisory_unlock/);
  assert.equal(queries.length, 2);
});

test("Parallelen Import überspringen und Sperre auch nach Parserfehler freigeben", async () => {
  let unlocked = false;
  const busy = { query: async () => ({ rows: [{ locked: false }] }) };
  assert.deepEqual(await importJobs({}, busy, undefined, "test-customer"), { skipped: true });

  const lockClient = {
    async query(sql) {
      if (sql.includes("pg_advisory_unlock")) unlocked = true;
      return { rows: [{ locked: true }] };
    },
  };
  await assert.rejects(importJobs(databaseStub(), lockClient, async () => "ungültig", "test-customer"));
  assert.equal(unlocked, true);
});

test("Retry-After als Sekunden oder Datum und exponentielle Wartezeit", () => {
  assert.equal(retryDelay("120", 0), 120_000);
  assert.equal(retryDelay("Sun, 15 Nov 2026 12:02:00 GMT", 0, Date.parse("2026-11-15T12:00:00Z")), 120_000);
  assert.equal(retryDelay(null, 2), 240_000);
});

for (const bodyTimeout of [
  false,
  true
]) {
  test(`Timeout ${bodyTimeout ? "im Antwortinhalt" : "bei der Anfrage"} wird nicht wiederholt`, async (context) => {
    const waits = [];
    const fail = async () => { throw new DOMException(JOB_ERRORS.timeout, "TimeoutError"); };
    const request = context.mock.method(globalThis, "fetch", async () => {
      if (!bodyTimeout) return fail();
      return {
        ok: true,
        text: fail,
      };
    });
    await assert.rejects(fetchPage("https://example.test/jobs", async (delay) => waits.push(delay)), {
      name: "TimeoutError",
    });
    assert.equal(request.mock.callCount(), 1);
    assert.equal(waits.length, 1);
    assert.ok(waits[0] >= 5000 && waits[0] <= 10_000);
  });
}

test("Nach Timeout weiterarbeiten, Teilergebnisse erhalten und Durchlauf als fehlgeschlagen speichern", async (context) => {
  context.mock.method(console, "error", () => { });
  const database = databaseStub();
  const states = [];
  const completed = [];
  const pages = [];
  let unlocked = false;
  database.jobImportState.update = async ({ data }) => states.push(data);
  database.jobGroup.findMany = async () => groups("erste", "zweite");
  database.jobCombinationResult.upsert = async ({ where }) => completed.push(where.userId_scopeId_termId.termId);
  const lock = {
    query: async (sql) => {
      if (sql.includes("pg_advisory_unlock")) unlocked = true;
      return { rows: [{ locked: true }] };
    },
  };
  await assert.rejects(importJobs(database, lock, async (url) => {
    const page = Number(url.searchParams.get("page"));
    pages.push(`${url.pathname}:${page}`);
    if (url.pathname.endsWith("erste") && page === 2) {
      throw new DOMException(JOB_ERRORS.timeout, "TimeoutError");
    }
    return fixture(page, url.pathname.endsWith("erste") ? 50 : 1, [pages.length]);
  }, "test-customer"), { message: JOB_ERRORS.partial });
  assert.deepEqual(pages, [
    "/jobs/erste:1",
    "/jobs/erste:2",
    "/jobs/zweite:1",
  ]);
  assert.deepEqual(completed, [
    7,
    8
  ]);
  assert.equal(states.at(-1).inserted, 2);
  assert.equal(states.at(-1).succeeded, false);
  assert.equal(states.at(-1).running, false);
  assert.equal(unlocked, true);
});

test("Zugriffssperren beenden den Durchlauf sofort ohne weitere Suchgruppe", async (context) => {
  context.mock.method(console, "error", () => { });
  const database = databaseStub();
  database.jobGroup.findMany = async () => groups("erste", "zweite");
  const request = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  const lock = { query: async () => ({ rows: [{ locked: true }] }) };
  await assert.rejects(importJobs(database, lock, (url) => fetchPage(url, async () => { }), "test-customer"), {
    message: JOB_ERRORS.blocked,
    httpStatus: 403,
  });
  assert.equal(request.mock.callCount(), 1);
});


test("Timeout auf Seite sieben speichert sechs Seiten und 150 von 266 Treffern", async (context) => {
  context.mock.method(console, "error", () => { });
  const database = databaseStub();
  const progress = [];
  const pages = [];
  let firstPageUrl;
  database.jobCombinationResult.upsert = async (update) => progress.push(update);
  const lock = { query: async () => ({ rows: [{ locked: true }] }) };
  await assert.rejects(importJobs(database, lock, async (url) => {
    const page = Number(url.searchParams.get("page"));
    pages.push(page);
    if (page === 1) firstPageUrl = url.href;
    if (page === 7) throw new DOMException(JOB_ERRORS.timeout, "TimeoutError");
    return fixture(page, 266, Array.from({ length: 25 }, (_, index) => page * 25 + index));
  }, "test-user"), { message: JOB_ERRORS.partial });
  assert.deepEqual(pages, [
    1,
    2,
    3,
    4,
    5,
    6,
    7
  ]);
  assert.equal(progress.length, 1);
  assert.deepEqual(progress[0].update, {
    lastRequestUrl: firstPageUrl,
    lastResultCount: 266,
    lastMainCount: null,
    lastRegionalCount: null,
    lastSemanticCount: null,
    lastTotalPages: 11,
    lastScannedPages: 6,
    lastScannedCount: 150,
    lastScanComplete: false,
    lastFetchedAt: progress[0].update.lastFetchedAt,
  });
  assert.equal(progress[0].where.userId_scopeId_termId.userId, "test-user");
});

test("Timeout auf der ersten Seite speichert unbekannte Gesamtzahlen statt null Treffer", async (context) => {
  context.mock.method(console, "error", () => { });
  const database = databaseStub();
  let progress;
  database.jobCombinationResult.upsert = async ({ update }) => { progress = update; };
  const lock = { query: async () => ({ rows: [{ locked: true }] }) };
  await assert.rejects(importJobs(database, lock, async () => {
    throw new DOMException(JOB_ERRORS.timeout, "TimeoutError");
  }, "test-user"));
  assert.equal(progress.lastResultCount, null);
  assert.equal(progress.lastTotalPages, null);
  assert.equal(progress.lastScannedPages, 0);
  assert.equal(progress.lastScannedCount, 0);
  assert.equal(progress.lastScanComplete, false);
});

test("Stopp beendet einen laufenden Abruf und alle weiteren Suchgruppen", { timeout: 5000 }, async () => {
  const database = databaseStub();
  let stopRequested = false;
  let finalState;
  let progress;
  const pages = [];
  const queries = [];
  database.jobImportState.findUniqueOrThrow = async () => ({ stopRequested });
  database.jobImportState.update = async ({ data }) => { finalState = data; };
  database.jobGroup.findMany = async () => groups("erste", "zweite");
  database.jobCombinationResult.upsert = async ({ update }) => { progress = update; };
  const lock = {
    query: async (sql) => {
      queries.push(sql);
      return { rows: [{ locked: true }] };
    },
  };
  const result = await importJobs(database, lock, async (url, _wait, signal) => {
    const page = Number(url.searchParams.get("page"));
    pages.push(page);
    if (page === 1) return fixture(1, 55, [1]);
    stopRequested = true;
    return new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  }, "test-user");
  assert.deepEqual(pages, [
    1,
    2
  ]);
  assert.equal(result.stopped, true);
  assert.equal(result.inserted, 1);
  assert.equal(progress.lastScannedPages, 1);
  assert.equal(progress.lastScannedCount, 1);
  assert.equal(progress.lastScanComplete, false);
  assert.equal(finalState.stopped, true);
  assert.equal(finalState.running, false);
  assert.equal(finalState.stopRequested, false);
  assert.match(queries.at(-1), /pg_advisory_unlock/);
});

test("Ein Stopp unterbricht die Pause vor einem HTTP-Abruf", async (context) => {
  const controller = new AbortController();
  const request = context.mock.method(globalThis, "fetch", async () => new Response(""));
  const result = fetchPage("https://example.test/jobs", undefined, controller.signal);
  controller.abort(new Error(JOB_ERRORS.stopped));
  await assert.rejects(result, { name: "AbortError" });
  assert.equal(request.mock.callCount(), 0);
});

test("Ein Stopp bricht fetch mit dem Stoppsignal ab statt als Timeout zu gelten", async (context) => {
  const controller = new AbortController();
  const reason = Object.assign(new Error(JOB_ERRORS.stopped), { code: "IMPORT_STOPPED" });
  context.mock.method(globalThis, "fetch", async (_url, { signal }) => {
    setImmediate(() => controller.abort(reason));
    return new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  });
  await assert.rejects(fetchPage("https://example.test/jobs", async () => { }, controller.signal), {
    code: "IMPORT_STOPPED",
  });
});

function visibleResults(count, status, ids) {
  const links = fixture(1, ids.length, ids).split('">').slice(1).join('">');
  return `<span data-at="search-jobs-count">${count}</span><span role="status">${status}</span>${links}`;
}

test("Sichtbare Trefferzahl und Navigation ersetzen fehlende Metadaten", () => {
  const result = parseSearchPage(visibleResults("1.234", "Page 2 of 50", [5]), 2);
  assert.equal(result.total, 1234);
  assert.equal(result.totalPages, 50);
  assert.equal(result.urls.length, 1);
  assert.equal(parseSearchPage(visibleResults(28, "Seite 1 von 2", [1]), 1).totalPages, 2);
  assert.equal(parseSearchPage(visibleResults(1, "", [1]), 1).totalPages, 1);
  assert.equal(parseSearchPage(visibleResults(0, "", []), 1).total, 0);
});

test("Fehlende oder widersprüchliche Seitennavigation nicht als vollständigen Import werten", () => {
  assert.throws(() => parseSearchPage(visibleResults(28, "", [1]), 1), { message: JOB_ERRORS.metadata });
  assert.throws(() => parseSearchPage(visibleResults(28, "Page 1 of 2", [1]), 2), { message: JOB_ERRORS.pagination });
  assert.throws(() => parseSearchPage(visibleResults(28, "Page 2 of 1", [1]), 2), { message: JOB_ERRORS.metadata });
  assert.throws(() => parseSearchPage(visibleResults(28, "Page 1 of 2", []), 1), { message: JOB_ERRORS.links });
});

test("Maskierte JSON-Felder und als Zeichenketten gelieferte Zahlen lesen", () => {
  const html = fixture(1, 26, [1]).replaceAll("&#34;", '\\"').replace(":26", ':"26"');
  assert.equal(parseSearchPage(html, 1).totalPages, 2);
});

for (const failedPage of [1, 2]) {
  test(`Parserfehler auf Seite ${failedPage} protokollieren und nächste Suchgruppe abschließen`, async (context) => {
    const logs = [];
    context.mock.method(console, "error", (line) => logs.push(JSON.parse(line)));
    const database = databaseStub();
    const progress = [];
    database.jobGroup.findMany = async () => groups("test-1", "test-2");
    database.jobCombinationResult.upsert = async ({ update }) => progress.push(update);
    const lock = { query: async () => ({ rows: [{ locked: true }] }) };
    const load = async (url) => {
      const first = url.pathname.endsWith("-1");
      const page = Number(url.searchParams.get("page"));
      if (first && page === failedPage) return "<html>Unbekannter Inhalt</html>";
      return fixture(page, first ? 26 : 1, [first ? 11 : 22]);
    };

    await assert.rejects(importJobs(database, lock, load, "test-customer"), { message: JOB_ERRORS.partial });
    assert.equal(progress.length, 2);
    assert.equal(progress[0].lastScanComplete, false);
    assert.equal(progress[0].lastScannedPages, failedPage - 1);
    assert.equal(progress[0].lastResultCount, failedPage === 1 ? null : 26);
    assert.equal(progress[1].lastScanComplete, true);
    assert.equal(logs[0].phase, "Suchseite auswerten");
    assert.equal(logs[0].visiblePagination, false);
    assert.equal(logs[0].linkCount, 0);
    assert.equal(logs[0].page, failedPage);
    assert.ok(!JSON.stringify(logs).includes("Unbekannter Inhalt"));
  });
}

test("Portaldaten über den bereinigten Link zuordnen und fehlende Daten beim Wiederfund ergänzen", async () => {
  const links = fixture(1, 2, [11, 22]);
  const items = [
    {
      url: "/stellenangebote--Test--22-inline.html?source=other",
      datePosted: "2026-12-08T03:03:23.457Z",
      publishToDate: "2026-12-23T02:54:14.193Z",
    },
    {
      url: "/stellenangebote--Test--11-inline.html",
      datePosted: "2026-12-05T05:30:00+01:00",
    },
  ];
  const state = JSON.stringify({ searchResults: { items } });
  const result = parseSearchPage(links + `<script>window.__PRELOADED_STATE__["app-unifiedResultlist"] = ${state};</script>`, 1);
  assert.equal(result.dates.get(result.urls[0]).publishedAt.toISOString(), "2026-12-05T04:30:00.000Z");

  const database = databaseStub();
  database.jobListing.findMany = async ({ where }) => where.OR ? [] : [{ url: result.urls[0] }];
  const updates = [];
  database.jobListing.updateMany = async update => updates.push(update);
  database.jobListing.createManyAndReturn = async ({ data }) => {
    assert.deepEqual(data, [{
      userId: "test",
      url: result.urls[1],
      publishedAt: new Date(items[0].datePosted),
      validThrough: new Date(items[0].publishToDate),
    }]);
    return [{ id: 1 }];
  };
  assert.equal(await saveNewUrls(database, result.urls, "test", result.dates), 1);
  assert.deepEqual(updates, [{
    where: {
      userId: "test",
      url: result.urls[0],
      publishedAt: null,
    },
    data: { publishedAt: new Date("2026-12-05T04:30:00Z") },
  }]);
});

test("Fehlende oder ungültige Datumsangaben verhindern den Import nicht", () => {
  const links = fixture(1, 1, [12]);
  const item = {
    url: "/stellenangebote--Test--12-inline.html",
    datePosted: "2026-02-31T02:00:00Z",
    publishToDate: "unbekannt",
  };
  const state = JSON.stringify({ searchResults: { items: [item] } });
  const result = parseSearchPage(links + `<script>window.__PRELOADED_STATE__["app-unifiedResultlist"] = ${state};</script>`, 1);
  assert.deepEqual(result.dates.get(result.urls[0]), {});
  assert.equal(parseSearchPage(links, 1).dates.size, 0);
});

test("Beim Wiederfund bestehende Datumsangaben erhalten und widersprüchliche Zeiträume vermeiden", async () => {
  const database = databaseStub();
  const publishedAt = new Date("2026-12-10T12:00:00Z");
  const validThrough = new Date("2026-12-31T12:00:00Z");
  const older = new Date("2026-12-01T12:00:00Z");
  const updates = [];
  database.jobListing.findMany = async () => [
    {
      url: "vorhanden",
      publishedAt,
      validThrough,
    },
    {
      url: "teilweise",
      publishedAt,
      validThrough: null,
    },
    {
      url: "widerspruch",
      publishedAt,
      validThrough: null,
    },
  ];
  database.jobListing.updateMany = async update => updates.push(update);
  const dates = new Map();
  dates.set("vorhanden", { publishedAt: older });
  dates.set("teilweise", {
    publishedAt: older,
    validThrough,
  });
  dates.set("widerspruch", { validThrough: older });

  assert.equal(await saveNewUrls(database, [...dates.keys()], "test", dates), 0);
  assert.deepEqual(updates, [{
    where: {
      userId: "test",
      url: "teilweise",
      validThrough: null,
    },
    data: { validThrough },
  }]);
});


function sectionPage(page, sections, counters) {
  const ids = sections.map((_, index) => page * 100 + index);
  const items = ids.map((id, index) => ({
    url: "/stellenangebote--Test--" + id + "-inline.html",
    section: sections[index],
  }));
  const state = JSON.stringify({ searchResults: { items, meta: { counters } } });
  return fixture(page, 26, ids)
    + '<script>window.__PRELOADED_STATE__["app-unifiedResultlist"] = ' + state + ';</script>';
}

async function runSectionImport(includeSemantic, html) {
  const database = databaseStub();
  const saved = [];
  let progress;
  if (includeSemantic !== undefined) database.jobImportState.findUnique = async () => ({ includeSemantic });
  database.jobCombinationResult.upsert = async ({ update }) => { progress = update; };
  database.jobListing.createManyAndReturn = async ({ data }) => {
    saved.push(...data.map(row => row.url));
    return data.map(({ url }, id) => ({ id, url }));
  };
  const lock = { query: async () => ({ rows: [{ locked: true }] }) };
  const load = url => html(Number(url.searchParams.get("page")));
  await importJobs(database, lock, load, "test-customer");
  return { saved, progress };
}

test("Standardimport übernimmt Haupt- und Regionaltreffer und spart reine Empfehlungsseiten", async () => {
  const counters = { main: 1, regional: 1, semantic: 24 };
  const html = page => sectionPage(page, page === 1
    ? ["main", "regional", ...Array(23).fill("semantic")] : ["semantic"], counters);
  const { saved, progress } = await runSectionImport(undefined, html);
  assert.deepEqual(saved, [100, 101].map(id => "https://www.stepstone.de/stellenangebote--Test--" + id + "-inline.html"));
  assert.equal(progress.lastScannedPages, 1);
  assert.equal(progress.lastTotalPages, 2);
  assert.equal(progress.lastScannedCount, 2);
  assert.equal(progress.lastMainCount, 1);
  assert.equal(progress.lastRegionalCount, 1);
  assert.equal(progress.lastSemanticCount, 24);
  assert.equal(progress.lastScanComplete, true);
  const all = await runSectionImport(true, html);
  assert.equal(all.saved.length, 26);
  assert.equal(all.progress.lastScannedPages, 2);
});

test("Reine Empfehlungen ergeben einen erfolgreichen leeren Import", async () => {
  const { saved, progress } = await runSectionImport(false, page =>
    sectionPage(page, Array(25).fill("semantic"), { main: 0, regional: 0, semantic: 26 }));
  assert.equal(saved.length, 0);
  assert.equal(progress.lastScannedPages, 1);
  assert.equal(progress.lastScanComplete, true);
});

test("Unklare Kategorien behalten und trotz Empfehlungen weitere Seiten prüfen", async () => {
  const { saved, progress } = await runSectionImport(false, page =>
    sectionPage(page, page === 1 ? [undefined, "semantic", "neu"] : ["main"], undefined));
  assert.equal(saved.length, 3);
  assert.match(saved[2], /--200-inline/);
  assert.equal(progress.lastScannedPages, 2);
});

test("Portalzahlen nur einmal zählen und unbekannte Treffer als Rest erhalten", async () => {
  const { progress } = await runSectionImport(true, page =>
    sectionPage(page, page === 1 ? ["main", "regional"] : ["semantic"], { main: 1, regional: 1, semantic: 23 }));
  assert.equal(progress.lastMainCount, 1);
  assert.equal(progress.lastRegionalCount, 1);
  assert.equal(progress.lastSemanticCount, 23);
  assert.equal(progress.lastResultCount, 26);
});

test("Ohne Zähler die vollständige Liste vor dem Filtern auswerten", async () => {
  const { progress } = await runSectionImport(false, page =>
    sectionPage(page, page === 1 ? ["main", ...Array(24).fill("semantic")] : ["neu"], undefined));
  assert.equal(progress.lastMainCount, 1);
  assert.equal(progress.lastRegionalCount, 0);
  assert.equal(progress.lastSemanticCount, 24);
  assert.equal(progress.lastScannedCount, 2);
});
