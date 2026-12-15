import { setTimeout as sleep } from "node:timers/promises";
import { JOB_ERRORS } from "./errors/index.mjs";
import {
  fetchPage,
  HTTP_STATUS,
  LOCK_ID,
} from "./import.mjs";
import { normalizeJobUrl } from "./parser.mjs";


function classifyPage(html) {
  // Nur eigenständige Hinweise auswerten, keine Texte in Skripten oder Empfehlungen.
  const content = html.replace(/<!--[^]*?-->|<script\b[^>]*>[^]*?<\/script>/gi, "");
  const heading = /<(title|h1)\b[^>]*>\s*(?:diese[rs]? )?(?:stellenanzeige|stellenangebot|stelle|anzeige|job) (?:ist )?(?:leider )?(?:abgelaufen|ausgelaufen|nicht mehr (?:verfügbar|online|aktiv))[.!]?\s*(?:[|–-]\s*StepStone)?\s*<\/\1>/i;
  if (heading.test(content)) return "expired";
  if (/"@type"\s*:\s*"JobPosting"/i.test(html)) return "available";

  return "unclear";
}

export async function checkListing(value, loadPage = fetchPage, wait) {
  try {
    const url = normalizeJobUrl(value);
    if (!url) return "unclear";

    const parsed = new URL(url);
    if (parsed.username || parsed.password) return "unclear";

    return classifyPage(await loadPage(url, wait));
  } catch (error) {
    const status = error?.httpStatus;
    if (status === HTTP_STATUS.NOT_FOUND || status === HTTP_STATUS.GONE) return "expired";
    if (status === HTTP_STATUS.FORBIDDEN || status === HTTP_STATUS.TOO_MANY_REQUESTS) throw error;

    return "unclear";
  }
}

export async function checkNextListing(database, lockClient, loadPage = fetchPage) {
  const lock = await lockClient.query("SELECT pg_try_advisory_lock($1) AS locked", [LOCK_ID]);
  if (!lock.rows[0].locked) return false;

  try {
    const state = await database.jobAvailability.findFirst({
      where: {
        active: true,
        user: { active: true },
      },
      orderBy: { updatedAt: "asc" },
    });
    if (!state) return false;

    const {
      userId,
      runId,
      processed,
    } = state;
    const where = {
      userId,
      runId,
      processed,
      active: true,
      user: { active: true },
    };
    const listing = {
      userId,
      id: state.jobIds[processed],
      status: "PENDING",
    };
    const job = await database.jobListing.findFirst({
      where: listing,
      select: { url: true },
    });

    // Auch vor Wiederholungen nach Retry-After den Auftrag erneut prüfen.
    async function wait(delay) {
      await sleep(delay);
      const current = await database.jobAvailability.findFirst({
        where,
        select: { userId: true },
      });
      if (!current) throw new Error(JOB_ERRORS.stopped);
    }

    let result;
    try {
      if (job) result = await checkListing(job.url, loadPage, wait);
    } catch (error) {
      await database.jobAvailability.updateMany({
        where,
        data: {
          active: false,
          blocked: true,
          jobIds: [],
        },
      });
      throw error;
    }

    // Stopp und Neustart machen noch ausstehende Antworten des alten Laufs ungültig.
    await database.$transaction(async (transaction) => {
      const finished = processed + 1 >= state.total;
      const progress = await transaction.jobAvailability.updateMany({
        where,
        data: {
          processed: { increment: 1 },
          unclear: { increment: result === "unclear" ? 1 : 0 },
          active: !finished,
          ...(finished && { jobIds: [] }),
        },
      });
      if (!progress.count || result !== "expired") return;

      const changed = await transaction.jobListing.updateMany({
        where: {
          ...listing,
          url: job.url,
        },
        data: { status: "AUSGELAUFEN" },
      });
      if (changed.count) await transaction.jobAvailability.update({
        where: { userId },
        data: { expired: { increment: 1 } },
      });
    });

    return true;
  } finally {
    await lockClient.query("SELECT pg_advisory_unlock($1)", [LOCK_ID]);
  }
}
