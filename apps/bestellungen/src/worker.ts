import {
  Logger,
  Module,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Datenbank } from "./datenbank";
import { fehler } from "./lib/http/errors";
import { Versand } from "./versand";


@Module({
  providers: [
    Datenbank,
    Versand,
  ],
})
class WorkerModul {}

async function starten() {
  const app = await NestFactory.createApplicationContext(WorkerModul);
  app.enableShutdownHooks();
}

starten().catch(() => {
  Logger.error(fehler.start);
  process.exit(1);
});
