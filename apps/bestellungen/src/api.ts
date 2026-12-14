import {
  Logger,
  Module,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  DocumentBuilder,
  SwaggerModule,
} from "@nestjs/swagger";
import {
  BestellController,
  Bestellungen,
} from "./bestellungen";
import { Datenbank } from "./datenbank";
import { fehler } from "./lib/http/errors";


@Module({
  controllers: [BestellController],
  providers: [
    Datenbank,
    Bestellungen,
  ],
})
class ApiModul {}

async function starten() {
  const app = await NestFactory.create(ApiModul);
  app.enableShutdownHooks();
  app.enableCors({ origin: /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ });

  const config = new DocumentBuilder().setTitle("Lokale Bestellverwaltung").setVersion("1").build();
  const dokument = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("bestellungen/docs", app, dokument, { jsonDocumentUrl: "bestellungen/openapi.json" });

  await app.listen(3000, process.env.API_HOST ?? "127.0.0.1");
}

starten().catch(() => {
  Logger.error(fehler.start);
  process.exit(1);
});
