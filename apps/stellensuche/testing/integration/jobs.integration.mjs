import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";
import { PrismaClient } from "@prisma/client";
import {
  loadImportUsers,
  claimScheduledImport,
} from "../../scripts/jobs/schedule.mjs";
import { JOB_ERRORS } from "../../scripts/jobs/errors/index.mjs";
import { recoverImports } from "../../scripts/jobs/recovery.mjs";
import { importJobs } from "../../scripts/jobs/import.mjs";
import { loadSearches } from "../../scripts/jobs/searches.mjs";
import { TEST_DATABASE_URL } from "../support/environment.mjs";


async function loadSearchUrls(database, userId) {
  return (await loadSearches(database, userId)).map(search => search.requestUrl);
}

async function setupGroups(database, userId) {
  await database.jobGroup.create({
    data: {
      userId,
      title: "Bereich",
      template: "https://www.stepstone.de/jobs/test",
      isScope: true,
    },
  });
  return database.jobGroup.create({
    data: {
      userId,
      title: "Test",
      isScope: false,
    },
  });
}

function pageHtml(page, id) {
  return JSON.stringify({
    searchResultsDisplayedPageNumber: page,
    searchResultsTotalJobCount: 55,
    ssaResultsPerPage: 25,
  }) + `<a data-at="job-item-title" href="https://www.stepstone.de/stellenangebote--Test--${id}-inline.html?tracking=1">Stelle</a>`;
}

test("PostgreSQL: Suchliste, Pagination, Duplikate, Reihenfolge und Importsperre", async () => {
  const prisma = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
  const rollback = Symbol("Teständerungen zurückrollen");
  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  const competitor = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  await competitor.connect();

  try {
    await prisma.$transaction(async (database) => {
      const { id: userId } = await database.user.create({
        data: {
          email: `${randomUUID()}@example.test`,
          passwordHash: "",
          name: "Importtest",
          role: "SUPER_ADMIN"
        }
      });
      await database.jobListing.deleteMany();
      assert.deepEqual(await importJobs(database, client, undefined, userId), {
        skipped: false,
        inserted: 0,
      });

      const term = await setupGroups(database, userId);
      const inactive = await database.jobGroup.create({
        data: {
          userId,
          title: "Inaktiv",
          isScope: false,
          active: false,
        },
      });
      assert.equal((await loadSearchUrls(database, userId)).length, 1);

      const pages = [];
      await database.jobImportState.update({
        where: { userId },
        data: { requested: true },
      });
      const loadPage = async (url) => {
        const state = await database.jobImportState.findUniqueOrThrow({ where: { userId } });
        assert.equal(state.running, true);
        assert.equal(state.requested, false);
        const page = Number(url.searchParams.get("page"));
        pages.push(page);
        return pageHtml(page, page);
      };
      assert.equal((await importJobs(database, client, loadPage, userId)).inserted, 3);
      const importState = await database.jobImportState.findUniqueOrThrow({ where: { userId } });
      assert.equal(importState.running, false);
      assert.equal(importState.succeeded, true);
      assert.equal(importState.inserted, 3);
      const resultWhere = {
        userId,
        termId: term.id,
      };
      const recorded = await database.jobCombinationResult.findFirstOrThrow({ where: resultWhere });
      assert.equal(recorded.lastResultCount, 55);
      assert.equal(recorded.lastScannedPages, 3);
      assert.equal(recorded.lastTotalPages, 3);
      assert.equal(recorded.lastScannedCount, 3);
      assert.equal(recorded.lastScanComplete, true);
      assert.ok(recorded.lastFetchedAt instanceof Date);
      assert.equal(await database.jobCombinationResult.count({ where: { termId: inactive.id } }), 0);
      assert.deepEqual(pages, [
        1,
        2,
        3,
      ]);
      const original = await database.jobListing.findMany({ orderBy: { id: "asc" } });
      assert.equal((await importJobs(database, client, loadPage, userId)).inserted, 0);
      assert.deepEqual(await database.jobListing.findMany({ orderBy: { id: "asc" } }), original);

      // Ein später hinzugefügter Suchauftrag wird beim nächsten Durchlauf gelesen.
      await database.jobGroup.create({
        data: {
          userId,
          title: "Neu",
          isScope: false,
        },
      });
      const updated = await importJobs(database, client, async (url) => {
        const page = Number(url.searchParams.get("page"));
        return pageHtml(page, url.pathname.endsWith("/neu") ? page + 10 : page);
      }, userId);
      assert.equal(updated.inserted, 3);
      const ordered = await database.jobListing.findMany({
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
      });
      assert.match(ordered[0].url, /--13-inline.html$/);
      assert.equal(ordered.length, 6);

      await client.query("SELECT pg_advisory_lock(74195621)");
      try {
        assert.deepEqual(await importJobs(database, competitor, undefined, userId), { skipped: true });
      } finally {
        await client.query("SELECT pg_advisory_unlock(74195621)");
      }

      // Unterschiedliche Abbruchseiten verhindern, dass ein alter Teilstand den Test erfüllt.
      for (const failedPage of [
        2,
        3,
      ]) {
        const followingPages = [];
        const loadWithFailure = async (url) => {
          const page = Number(url.searchParams.get("page"));
          if (url.pathname === "/jobs/neu") {
            followingPages.push(page);
            return pageHtml(page, page + 10);
          }

          if (page !== failedPage) return pageHtml(page, page);
          if (failedPage === 2) return "ungültige Antwort";
          throw new DOMException("", "TimeoutError");
        };

        await assert.rejects(importJobs(database, client, loadWithFailure, userId), { message: JOB_ERRORS.partial });
        const state = await database.jobImportState.findUniqueOrThrow({ where: { userId } });
        assert.equal(state.succeeded, false);

        const partial = await database.jobCombinationResult.findFirstOrThrow({ where: resultWhere });
        assert.equal(partial.lastResultCount, 55);
        assert.equal(partial.lastTotalPages, 3);
        assert.equal(partial.lastScannedPages, failedPage - 1);
        assert.equal(partial.lastScannedCount, failedPage - 1);
        assert.equal(partial.lastScanComplete, false);

        assert.deepEqual(followingPages, [
          1,
          2,
          3,
        ]);
      }

      await importJobs(database, client, async () => JSON.stringify({
        searchResultsDisplayedPageNumber: 1,
        searchResultsTotalJobCount: 0,
        ssaResultsPerPage: 25,
      }), userId);
      const empty = await database.jobCombinationResult.findFirstOrThrow({ where: resultWhere });
      assert.equal(empty.lastResultCount, 0);
      assert.equal(empty.lastScanComplete, true);

      const available = await competitor.query("SELECT pg_try_advisory_lock(74195621) AS locked");
      assert.equal(available.rows[0].locked, true);
      await competitor.query("SELECT pg_advisory_unlock(74195621)");
      // Gleiche URLs sind je Benutzer erlaubt; Import und Markierungen bleiben getrennt.
      const other = await database.user.create({
        data: {
          email: `${randomUUID()}@example.test`,
          passwordHash: "",
          name: "Zweiter Importbenutzer"
        }
      });
      await setupGroups(database, other.id);
      const firstState = await database.jobImportState.findUniqueOrThrow({ where: { userId } });
      assert.equal((await importJobs(database, client, async (url) => {
        const page = Number(url.searchParams.get("page"));
        return pageHtml(page, page);
      }, other.id)).inserted, 3);
      assert.equal(await database.jobListing.count({ where: { userId: other.id } }), 3);
      assert.deepEqual(await database.jobImportState.findUniqueOrThrow({ where: { userId } }), firstState);
      const own = await database.jobListing.findFirstOrThrow({ where: { userId } });
      await database.jobListing.update({
        where: { id: own.id },
        data: { status: "BEWORBEN" }
      });
      assert.equal(await database.jobListing.count({
        where: {
          userId: other.id,
          status: "BEWORBEN"
        }
      }), 0);
      await database.jobImportState.updateMany({ data: { requested: false } });
      await database.jobImportState.update({
        where: { userId },
        data: { requested: true }
      });
      assert.deepEqual((await loadImportUsers(database)).map(user => user.id), [userId]);
      await database.jobImportState.update({
        where: { userId },
        data: { requested: false },
      });
      assert.deepEqual(await loadImportUsers(database), []);
      const due = new Date("2026-11-17T09:00:00Z");
      await database.jobImportState.update({
        where: { userId },
        data: {
          scheduleTime: "10:00",
          nextScheduledAt: due,
        },
      });
      assert.deepEqual(await loadImportUsers(database, new Date("2026-11-17T08:59:00Z")), []);
      assert.deepEqual((await loadImportUsers(database, due)).map(user => user.id), [userId]);
      assert.equal(await claimScheduledImport(database, userId, due, due), true);
      assert.equal(await claimScheduledImport(database, userId, due, due), false);
      assert.deepEqual(await loadImportUsers(database, due), []);
      await database.jobGroup.deleteMany({ where: { userId } });
      const scopeIds = [];
      for (const template of [
        "https://www.stepstone.de/jobs/alt/in-ulm?radius=100&q=alt&page=4",
        "https://www.stepstone.de/jobs/home-office/alt?fre=38687&q=alt",
      ]) {
        const scope = await database.jobGroup.create({
          data: {
            userId,
            title: template,
            template,
            isScope: true,
          },
        });
        scopeIds.push(scope.id);
      }
      for (const title of [
        "+Java +Spring",
        "+Node.js +TypeScript",
        "Inaktiv",
      ]) {
        await database.jobGroup.create({
          data: {
            userId,
            title,
            isScope: false,
            active: title !== "Inaktiv",
          },
        });
      }
      const combinations = (await loadSearchUrls(database, userId)).map(url => new URL(url));
      assert.equal(combinations.length, 4);
      assert.ok(combinations.every(url => url.searchParams.get("orderByField") === "date" && !url.searchParams.has("page")));
      assert.equal(combinations[0].searchParams.get("q"), "+Java +Spring");
      assert.equal(combinations[0].searchParams.get("radius"), "100");
      assert.equal(combinations[1].searchParams.get("fre"), "38687");
      assert.equal(combinations[3].pathname, "/jobs/home-office/%2Bnodejs-%2Btypescript");

      const old = await database.jobListing.create({
        data: {
          userId,
          url: "https://www.stepstone.de/stellenangebote--Test--991-inline.html",
          trackScopes: false,
          status: "BEWORBEN",
        },
      });
      const loadGroup = async url => {
        const page = Number(url.searchParams.get("page"));
        if (page !== 1) return pageHtml(page, 990 + page);

        const item = {
          url: "/stellenangebote--Neuer-Titel--991-inline.html",
          datePosted: "2026-12-10T12:00:00Z",
          publishToDate: "2026-12-30T12:00:00Z",
        };
        const state = JSON.stringify({ searchResults: { items: [item] } });
        return pageHtml(page, 991).replace("Test--991", "Neuer-Titel--991")
          + `<script>window.__PRELOADED_STATE__["app-unifiedResultlist"] = ${state};</script>`;
      };
      assert.equal((await importJobs(database, client, loadGroup, userId)).inserted, 2);
      assert.equal((await importJobs(database, client, loadGroup, userId)).inserted, 0);
      assert.deepEqual(await database.jobListing.findUnique({ where: { id: old.id } }), {
        ...old,
        trackScopes: true,
        scopeIds,
        publishedAt: new Date("2026-12-10T12:00:00Z"),
        validThrough: new Date("2026-12-30T12:00:00Z"),
      });
      const found = await database.jobListing.findFirstOrThrow({
        where: {
          userId,
          url: { contains: "--992-inline" },
        },
      });
      assert.deepEqual(found.scopeIds, scopeIds);
      for (const listingId of [
        found.id,
        old.id,
      ]) {
        assert.equal(await database.jobListingMatch.count({
          where: {
            userId,
            listingId,
          },
        }), 4);
      }

      const results = await database.jobCombinationResult.findMany({ where: { userId } });
      assert.equal(results.length, 4);
      for (const result of results) {
        assert.equal(result.lastResultCount, 55);
        assert.equal(result.lastScannedCount, 3);
        assert.equal(result.lastScannedPages, 3);
        assert.equal(result.lastTotalPages, 3);
        assert.equal(result.lastScanComplete, true);
        assert.ok(result.lastFetchedAt instanceof Date);
      }

      const loadPartial = async url => {
        if (url.searchParams.get("q") === "+Java +Spring" && url.searchParams.get("radius") &&
          url.searchParams.get("page") === "2") return "ungültige Antwort";

        return loadGroup(url);
      };
      await assert.rejects(importJobs(database, client, loadPartial, userId), { message: JOB_ERRORS.partial });
      const updatedResults = await database.jobCombinationResult.findMany({ where: { userId } });
      assert.equal(updatedResults.length, 4);
      const incomplete = updatedResults.filter(result => !result.lastScanComplete);
      assert.equal(incomplete.length, 1);
      assert.equal(incomplete[0].scopeId, scopeIds[0]);
      assert.equal(incomplete[0].lastScannedCount, 1);
      assert.equal(incomplete[0].lastScannedPages, 1);
      assert.equal(incomplete[0].lastResultCount, 55);
      assert.equal(await database.jobCombinationResult.count({ where: { userId: other.id } }), 1);


      await database.jobGroup.update({
        where: { id: scopeIds[0] },
        data: { active: false },
      });
      await database.jobImportState.update({
        where: { userId },
        data: { newestFirst: false },
      });
      const remaining = await loadSearchUrls(database, userId);
      assert.equal(remaining.length, 2);
      assert.ok(remaining.every(url => !url.includes("orderByField")));

      const termId = results[0].termId;
      await database.jobGroup.update({
        where: { id: termId },
        data: {
          active: false,
          archived: true,
        },
      });
      const searches = await loadSearches(database, userId);
      assert.equal(searches.length, 1);
      assert.notEqual(searches[0].termId, termId);
      assert.equal(await database.jobListingMatch.count({
        where: {
          userId,
          termId,
          listingId: old.id,
        },
      }), 2);
      // Der alte Dienst hält seine Sperre noch. Auch ein zweiter Dienst darf den Lauf nicht beenden.
      const nextScheduledAt = new Date(Date.now() + 3600000);
      await database.jobImportState.update({
        where: { userId },
        data: {
          running: true,
          stopRequested: true,
          inserted: 42,
          nextScheduledAt,
        },
      });
      await database.jobImportState.update({
        where: { userId: other.id },
        data: {
          running: true,
          stopRequested: false,
        },
      });
      await client.query("SELECT pg_advisory_lock(74195621)");
      try {
        assert.equal(await recoverImports(database), 0);
        const running = await database.jobImportState.findUniqueOrThrow({ where: { userId } });
        assert.ok(running.running && running.stopRequested);
      } finally {
        await client.query("SELECT pg_advisory_unlock(74195621)");
      }

      // Nach Freigabe räumt die API nur das eigene Konto auf, der Dienst anschließend den Rest.
      assert.equal(await recoverImports(database, userId), 1);
      const stopped = await database.jobImportState.findUniqueOrThrow({ where: { userId } });
      assert.equal(stopped.running, false);
      assert.equal(stopped.stopRequested, false);
      assert.equal(stopped.stopped, true);
      assert.equal(stopped.succeeded, null);
      assert.equal(stopped.inserted, 0);
      assert.deepEqual(stopped.nextScheduledAt, nextScheduledAt);
      assert.ok(stopped.finishedAt instanceof Date);
      assert.ok(await database.jobListing.findUnique({ where: { id: old.id } }));
      assert.equal(await recoverImports(database), 1);
      const failed = await database.jobImportState.findUniqueOrThrow({ where: { userId: other.id } });
      assert.equal(failed.running, false);
      assert.equal(failed.stopped, false);
      assert.equal(failed.succeeded, false);
      assert.equal(await recoverImports(database), 0);

      throw rollback;
    }, { timeout: 30_000 });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await prisma.$disconnect();
    await client.end();
    await competitor.end();
  }
});
