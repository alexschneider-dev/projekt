import { setTimeout as sleep } from "node:timers/promises";
import {
  JOB_ERRORS,
  JOB_STOPPED_CODE,
} from "./errors/index.mjs";
import { jobErrorLog } from "./errors/log.mjs";
import { LOCK_ID } from "./recovery.mjs";
import { loadSearches } from "./searches.mjs";
import { createImportControl } from "./control.mjs";
import {
  withUserLock,
  remainingJobCapacity
} from "./limits.mjs";
import { claimScheduledImport } from "./schedule.mjs";
import {
  parseSearchPage,
  SearchPageError,
} from "./parser.mjs";


export const HTTP_STATUS = {
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  GONE: 410,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
};
export { LOCK_ID };

export function retryDelay(value, attempt, now = Date.now()) {
  if (value !== null) {
    const seconds = Number(value);
    const milliseconds = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
    if (Number.isFinite(milliseconds)) return Math.max(5000, milliseconds);
  }

  return 60_000 * 2 ** attempt;
}

export async function fetchPage(url, wait = sleep, stopSignal) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    stopSignal?.throwIfAborted();
    await wait(5000 + Math.floor(Math.random() * 5001), undefined, { signal: stopSignal });
    const timeoutSignal = AbortSignal.timeout(60_000);
    const signal = stopSignal ? AbortSignal.any([
      timeoutSignal,
      stopSignal
    ]) : timeoutSignal;
    let response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal,
        headers: { Accept: "text/html" },
      });
      // Auch das vollständige Lesen der Antwort unterliegt dem Zeitlimit.
      if (response.ok) return await response.text();
    } catch (error) {
      stopSignal?.throwIfAborted();
      if (!signal.aborted && error?.name !== "TimeoutError") throw error;

      // Bei Zeitüberschreitungen keine weiteren Abrufe dieser Suchgruppe versuchen.
      throw Object.assign(new Error(JOB_ERRORS.timeout, { cause: error }), { name: "TimeoutError" });
    }

    await response.body?.cancel();
    const fail = (message) => Object.assign(new Error(message), { httpStatus: response.status });
    if (response.status >= 300 && response.status < 400) throw fail(JOB_ERRORS.redirect);
    if (response.status === HTTP_STATUS.FORBIDDEN) throw fail(JOB_ERRORS.blocked);
    const retryable = response.status === HTTP_STATUS.TOO_MANY_REQUESTS
      || response.status >= HTTP_STATUS.INTERNAL_SERVER_ERROR;
    if (!retryable || attempt === 2) throw fail(JOB_ERRORS.response);

    const delay = retryDelay(response.headers.get("retry-after"), attempt);

    // Lange Retry-After-Werte in sichere Timer-Abschnitte teilen.
    for (let remaining = delay; remaining > 0; remaining -= 60_000) {
      await wait(Math.min(remaining, 60_000), undefined, { signal: stopSignal });
    }
  }
}

// StepStone kann den Titel im Pfad ändern, während die Anzeigen-ID gleich bleibt.
function listingKey(url) {
  if (!url.startsWith("https://www.stepstone.de/stellenangebote--")) return url;
  return url.match(/--\d+-inline\.html$/)?.[0] ?? url;
}

async function completeListingDates(database, userId, row, incoming) {
  if (!incoming) return;

  const data = {};
  if (!row.publishedAt && incoming.publishedAt &&
    (!row.validThrough || incoming.publishedAt <= row.validThrough)) {
    data.publishedAt = incoming.publishedAt;
  }
  if (!row.validThrough && incoming.validThrough &&
    (!row.publishedAt || incoming.validThrough >= row.publishedAt)) {
    data.validThrough = incoming.validThrough;
  }
  if (!Object.keys(data).length) return;

  await database.jobListing.updateMany({
    where: {
      userId,
      url: row.url,
      ...(data.publishedAt && { publishedAt: null }),
      ...(data.validThrough && { validThrough: null }),
    },
    data,
  });
}

export async function saveNewUrls(
  database,
  urls,
  userId,
  dates = new Map(),
  scopeId,
  termId,
  sections = new Map()
) {
  if (!userId) throw new Error(JOB_ERRORS.user);
  if (urls.length === 0) return 0;

  const listings = new Map();
  for (const url of urls) {
    const key = listingKey(url);
    if (!listings.has(key)) listings.set(key, url);
  }

  return withUserLock(database, userId, async (transaction, limits) => {
    const select = {
      id: true,
      url: true,
      publishedAt: true,
      validThrough: true,
    };
    const existing = await transaction.jobListing.findMany({
      where: {
        userId,
        url: { in: urls },
      },
      select,
    });
    const known = new Set(existing.map(row => listingKey(row.url)));
    const missingIds = [...listings.keys()].filter(key => key.startsWith("--") && !known.has(key));
    if (missingIds.length) {
      const matches = await transaction.jobListing.findMany({
        where: {
          userId,
          url: { startsWith: "https://www.stepstone.de/stellenangebote--" },
          OR: missingIds.map(id => ({ url: { endsWith: id } })),
        },
        select,
      });
      existing.push(...matches);
    }

    for (const row of existing) {
      const key = listingKey(row.url);
      known.add(key);
      await completeListingDates(transaction, userId, row, dates.get(listings.get(key)));
    }
    if (scopeId && existing.length) {
      await transaction.jobListing.updateMany({
        where: {
          userId,
          url: { in: existing.map(row => row.url) },
          NOT: { scopeIds: { has: scopeId } },
        },
        data: {
          trackScopes: true,
          scopeIds: { push: scopeId },
        },
      });
    }

    const count = Number.isFinite(limits.jobs) ? await transaction.jobListing.count({ where: { userId } }) : 0;
    const available = Math.max(0, limits.jobs - count);
    const fresh = [...listings.values()].filter(url => !known.has(listingKey(url))).slice(0, available);
    const created = fresh.length ? await transaction.jobListing.createManyAndReturn({
      select: { id: true, url: true },
      data: fresh.map(url => ({
        userId,
        url,
        ...dates.get(url),
        ...(scopeId && { scopeIds: [scopeId] }),
      })),
      skipDuplicates: true,
    }) : [];

    if (scopeId && termId) {
      const matches = [
        ...existing,
        ...created,
      ];
      if (matches.length) {
        const data = matches.map(({ id, url }) => {
          const section = sections.get(listings.get(listingKey(url)));
          return {
            userId,
            listingId: id,
            scopeId,
            termId,
            section: ["main", "regional", "semantic"].includes(section) ? section : null,
          };
        });
        await transaction.jobListingMatch.createMany({ data, skipDuplicates: true });

        // Beim Wiederfund nur diese Kombination aktualisieren. Unklare Angaben
        // überschreiben keine bereits bekannte Trefferart.
        const existingMatches = data.slice(0, existing.length).filter(row => row.section);
        for (const [section, rows] of Object.entries(Object.groupBy(existingMatches, row => row.section))) {
          await transaction.jobListingMatch.updateMany({
            where: {
              userId,
              scopeId,
              termId,
              listingId: { in: rows.map(row => row.listingId) },
              OR: [{ section: null }, { section: { not: section } }],
            },
            data: { section },
          });
        }
      }
    }

    return created.length;
  });
}

async function saveSearchProgress(database, search, userId, counts, progress) {
  const data = {
    lastMainCount: counts?.main ?? null,
    lastRegionalCount: counts?.regional ?? null,
    lastSemanticCount: counts?.semantic ?? null,
    ...progress,
    lastFetchedAt: new Date(),
  };

  const key = {
    userId,
    scopeId: search.scopeId,
    termId: search.termId,
  };
  await database.jobCombinationResult.upsert({
    where: { userId_scopeId_termId: key },
    create: {
      ...key,
      ...data,
    },
    update: data,
  });
}

export async function importJobs(database, lockClient, loadPage = fetchPage, userId, scheduledAt) {
  if (!userId) throw new Error(JOB_ERRORS.user);

  const lock = await lockClient.query("SELECT pg_try_advisory_lock($1) AS locked", [LOCK_ID]);
  if (!lock.rows[0].locked) return { skipped: true };

  let started = false;
  let inserted = 0;
  let succeeded = false;
  let stopped = false;
  let control;
  let failedSearches = 0;
  let context = {
    phase: "Startstatus speichern",
    userId,
  };
  try {
    if (scheduledAt && !await claimScheduledImport(database, userId, scheduledAt)) return { skipped: true };
    started = true;
    await database.jobImportState.upsert({
      create: {
        userId,
        requested: false,
        running: true,
        stopped: false,
        startedAt: new Date(),
      },
      where: { userId },
      update: {
        requested: false,
        running: true,
        stopped: false,
        startedAt: new Date(),
      },
    });
    control = createImportControl(database, userId);
    await control.check();
    context = {
      phase: "Suchgruppen laden",
      userId,
    };
    const searches = await loadSearches(database, userId);
    searchesLoop: for (const search of searches) {
      if (await remainingJobCapacity(database, userId) === 0) {
        console.log(JSON.stringify({
          message: "Stellenlimit erreicht. Kein weiterer Abruf erforderlich.",
          userId
        }));
        break;
      }
      console.log(JSON.stringify({
        message: "Suchgruppe gestartet.",
        userId,
        searchTitle: search.title,
      }));
      let totalPages = null;
      let total = null;
      let scannedPages = 0;
      const seen = new Set();
      const scanned = new Map();
      let counts = null;
      let targetCount = null;
      let filteredComplete = false;
      let lastRequestUrl = null;
      for (let page = 1; page <= (totalPages ?? 1); page += 1) {
        const url = new URL(search.requestUrl);
        url.searchParams.set("page", String(page));
        if (page === 1) lastRequestUrl = url.href;
        context = {
          phase: "Suchseite abrufen",
          userId,
          searchTitle: search.title,
          page,
        };
        let result;
        try {
          await control.check();
          const html = await loadPage(url, undefined, control.signal);
          control.signal.throwIfAborted();

          context.phase = "Suchseite auswerten";
          result = parseSearchPage(html, page);
          if (page === 1) {
            totalPages = Math.max(1, result.totalPages);
            total = result.total;
            // Die Zähler beziehen sich wie die Gesamtzahl auf die ganze Suche.
            counts = result.counts;
            if (!search.includeSemantic) targetCount = result.targetCount;
          }
          if (totalPages > 1000) throw new SearchPageError(JOB_ERRORS.metadata);
          if (result.urls.length > 0 && result.urls.every((entry) => scanned.has(entry))) {
            throw new SearchPageError(JOB_ERRORS.pagination);
          }
        } catch (error) {
          if (control.signal.aborted) error = control.signal.reason;
          const pageError = error instanceof SearchPageError;
          if (!pageError && error?.name !== "TimeoutError" && error?.code !== JOB_STOPPED_CODE) throw error;
          const phase = context.phase;

          context.phase = "Teilstand speichern";
          await saveSearchProgress(database, search, userId, counts, {
            lastRequestUrl,
            lastResultCount: total,
            lastTotalPages: totalPages,
            lastScannedPages: scannedPages,
            lastScannedCount: seen.size,
            lastScanComplete: false,
          });
          context.phase = "Suchseite abrufen";
          if (error?.code === JOB_STOPPED_CODE) throw error;
          failedSearches += 1;
          console.error(jobErrorLog(error, {
            ...context,
            phase,
            ...(pageError ? error.details : {}),
            nextSearch: true,
            scannedPages,
            totalPages,
            scannedCount: seen.size,
            total,
          }));
          continue searchesLoop;
        }

        // Die Seitenprüfung zählt alle Links, die Speicherung nur ausgewählte Treffer.
        const selected = result.urls.filter(url => {
          const section = result.sections.get(url);
          scanned.set(url, scanned.has(url) && scanned.get(url) !== section ? null : section);
          if (!["main", "regional", "semantic"].includes(section)) targetCount = null;
          return search.includeSemantic || section !== "semantic";
        });
        if (result.targetCount !== targetCount || result.total !== total) targetCount = null;

        context.phase = "Stellen speichern";
        inserted += await saveNewUrls(
          database,
          selected,
          userId,
          result.dates,
          search.scopeId,
          search.termId,
          result.sections
        );
        selected.forEach((entry) => seen.add(entry));
        scannedPages += 1;
        if (targetCount !== null && seen.size === targetCount) {
          filteredComplete = true;
          break;
        }
        if (await remainingJobCapacity(database, userId) === 0) break;
      }

      // Fehlende Portalzähler nur aus einer vollständig vorliegenden Trefferliste ableiten.
      if (!counts && scannedPages === totalPages && scanned.size === total) {
        counts = { main: 0, regional: 0, semantic: 0 };
        for (const section of scanned.values()) {
          if (Object.hasOwn(counts, section)) counts[section] += 1;
        }
      }
      context.phase = "Abrufstand speichern";
      await saveSearchProgress(database, search, userId, counts, {
        lastRequestUrl,
        lastResultCount: total,
        lastTotalPages: totalPages,
        lastScannedPages: scannedPages,
        lastScannedCount: seen.size,
        lastScanComplete: filteredComplete || scannedPages === totalPages,
      });
      console.log(JSON.stringify({
        message: "Suchgruppe abgeschlossen.",
        userId,
        searchTitle: search.title,
        totalPages,
        total,
      }));
    }

    if (failedSearches > 0) {
      context = {
        phase: "Durchlauf abschließen",
        userId,
        failedSearches,
      };
      throw new Error(JOB_ERRORS.partial);
    }

    await control.check();
    succeeded = true;
    return {
      skipped: false,
      inserted,
    };
  } catch (error) {
    if (error?.name === "AbortError" && control?.signal.aborted) error = control.signal.reason;
    if (error?.code === JOB_STOPPED_CODE) {
      stopped = true;
      console.log(jobErrorLog(error, context));
      return {
        skipped: false,
        stopped: true,
        inserted,
      };
    }
    // Den ursprünglichen Fehler festhalten, auch wenn das Speichern des Fehlerstatus anschließend scheitert.
    console.error(jobErrorLog(error, context));
    throw error;
  } finally {
    await control?.close();
    try {
      if (started) await database.jobImportState.update({
        where: { userId },
        data: {
          running: false,
          stopRequested: false,
          stopped,
          finishedAt: new Date(),
          succeeded,
          inserted,
        },
      });
    } finally {
      await lockClient.query("SELECT pg_advisory_unlock($1)", [LOCK_ID]);
    }
  }
}
