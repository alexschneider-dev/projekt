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
import { importJobs } from "../../scripts/jobs/import.mjs";
import {
  addSearchUrl,
  loadSearchUrls,
} from "../../scripts/jobs/searches.mjs";
import { TEST_DATABASE_URL } from "../support/environment.mjs";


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
    const seeded = await prisma.jobSearch.findMany();
    assert.ok(seeded.some((row) => row.url.includes("nextjs")));
    await prisma.$transaction(async (database) => {
      const { id: userId } = await database.user.create({
        data: {
          email: `${randomUUID()}@example.test`,
          passwordHash: "",
          name: "Importtest",
          role: "SUPER_ADMIN"
        }
      });
      await database.jobSearch.deleteMany();
      await database.jobListing.deleteMany();
      assert.deepEqual(await importJobs(database, client, undefined, userId), {
        skipped: false,
        inserted: 0,
      });

      const search = "https://www.stepstone.de/jobs/test?q=TypeScript";
      assert.equal(await addSearchUrl(database, search, userId), 1);
      assert.equal(await addSearchUrl(database, `${search}&page=2`, userId), 0);
      await assert.rejects(addSearchUrl(database, "https://example.org/jobs/test", userId));
      await database.jobSearch.create({
        data: {
          userId,
          url: "https://www.stepstone.de/jobs/inaktiv",
          active: false,
        },
      });
      assert.deepEqual(await loadSearchUrls(database, userId), [search]);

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
      const recorded = await database.jobSearch.findUniqueOrThrow({
        where: {
          userId_url: {
            userId,
            url: search
          }
        }
      });
      assert.equal(recorded.lastResultCount, 55);
      assert.equal(recorded.lastScannedPages, 3);
      assert.equal(recorded.lastTotalPages, 3);
      assert.equal(recorded.lastScannedCount, 3);
      assert.equal(recorded.lastScanComplete, true);
      assert.ok(recorded.lastFetchedAt instanceof Date);
      const inactive = await database.jobSearch.findUniqueOrThrow({
        where: {
          userId_url: {
            userId,
            url: "https://www.stepstone.de/jobs/inaktiv"
          }
        },
      });
      assert.equal(inactive.lastResultCount, null);
      assert.deepEqual(pages, [
        1,
        2,
        3,
      ]);
      const original = await database.jobListing.findMany({ orderBy: { id: "asc" } });
      assert.equal((await importJobs(database, client, loadPage, userId)).inserted, 0);
      assert.deepEqual(await database.jobListing.findMany({ orderBy: { id: "asc" } }), original);

      // Ein später hinzugefügter Suchauftrag wird beim nächsten Durchlauf gelesen.
      await addSearchUrl(database, "https://www.stepstone.de/jobs/neu", userId);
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

        const partial = await database.jobSearch.findUniqueOrThrow({ where: { id: recorded.id } });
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
      assert.equal((await database.jobSearch.findUniqueOrThrow({
        where: {
          userId_url: {
            userId,
            url: search
          }
        }
      })).lastResultCount, 0);

      await importJobs(database, client, async (url) => {
        const page = Number(url.searchParams.get("page"));
        if (url.pathname === "/jobs/test" && page === 1) {
          await database.jobSearch.update({
            where: {
              userId_url: {
                userId,
                url: search
              }
            },
            data: {
              url: `${search}&q2=neu`,
              lastResultCount: null,
              lastFetchedAt: null,
            },
          });
        }
        return pageHtml(page, page);
      }, userId);
      assert.equal((await database.jobSearch.findUniqueOrThrow({ where: { id: recorded.id } })).lastResultCount, null);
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
      await addSearchUrl(database, search, other.id);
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
      await database.jobSearch.updateMany({
        where: { userId },
        data: { active: false },
      });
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
