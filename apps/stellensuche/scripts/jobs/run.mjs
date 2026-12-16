import { setTimeout as sleep } from "node:timers/promises";
import { createRequire } from "node:module";
import pg from "pg";
import { PrismaClient } from "@prisma/client";
import { JOB_ERRORS } from "./errors/index.mjs";
import { jobErrorLog } from "./errors/log.mjs";
import { checkNextListing } from "./availability.mjs";
import { recoverImports } from "./recovery.mjs";
import { importJobs } from "./import.mjs";
import {
  IMPORT_INTERVAL_MS,
  loadImportUsers,
} from "./schedule.mjs";


const require = createRequire(import.meta.url);
require("@next/env").loadEnvConfig(process.cwd());

async function run() {
  if (!process.env.DATABASE_URL) throw new Error(JOB_ERRORS.database);

  const database = new PrismaClient();
  const once = process.argv.includes("--once");
  try {
    do {
      const running = await database.jobImportState.findFirst({
        where: { running: true },
        select: { id: true },
      });
      if (running) {
        const recovered = await database.$transaction(transaction => recoverImports(transaction));
        if (recovered) console.log(`Verwaiste Suchläufe abgeschlossen: ${recovered}.`);
      }

      const users = await loadImportUsers(database);
      let blocked = false;
      let checked = false;
      // Zwischen zwei Prüfungen haben fällige Suchaufträge Vorrang.
      const pending = !once && await database.jobAvailability.findFirst({
        where: {
          active: true,
          user: { active: true },
        },
        select: { userId: true },
      });
      if (pending) users.push({ availability: true });

      for (const user of users) {
        const lockClient = new pg.Client({
          connectionString: process.env.DATABASE_URL,
          connectionTimeoutMillis: 15_000,
          query_timeout: 60_000,
        });
        // Bei Verlust der Sperrverbindung sofort beenden; kein ungesperrter Import.
        lockClient.on("error", (error) => {
          console.error(jobErrorLog(error, { phase: "Sperrverbindung verloren" }));
          process.exit(1);
        });
        let phase = "Sperrverbindung aufbauen";
        try {
          await lockClient.connect();
          if (user.availability) {
            phase = "Verfügbarkeit prüfen";
            checked = await checkNextListing(database, lockClient);
            continue;
          }

          phase = "Import ausführen";
          const result = await importJobs(database, lockClient, undefined, user.id, user.scheduledAt);
          console.log(result.skipped
            ? "Stellenimport übersprungen: Ein Durchlauf läuft bereits."
            : result.stopped
              ? `Stellenimport gestoppt: ${result.inserted} neue Links.`
              : `Stellenimport abgeschlossen: ${result.inserted} neue Links.`);
        } catch (error) {
          console.error(jobErrorLog(error, {
            phase,
            userId: user.id,
          }));
          if (once) process.exitCode = 1;
          if (error.httpStatus === 403 || error.httpStatus === 429) {
            blocked = true;
            break;
          }
        } finally {
          await lockClient.end();
        }
      }

      if (once) break;
      if (blocked) {
        // Eine Sperre gilt für den Dienst, nicht nur für den aktuellen Benutzer.
        await sleep(IMPORT_INTERVAL_MS);
      } else if (!checked) {
        // Keine schnelle Schleife bei belegter Sperre oder lang laufenden Importen.
        await sleep(5000);
      }
    } while (true);
  } finally {
    await database.$disconnect();
  }
}

run().catch((error) => {
  console.error(jobErrorLog(error, { phase: "Importdienst" }));
  process.exitCode = 1;
});
