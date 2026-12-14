import {
  Body,
  Controller,
  Get,
  HttpException,
  Injectable,
  Logger,
  Param,
  Post,
} from "@nestjs/common";
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  type SchemaObject,
} from "@nestjs/swagger";
import { createClient } from "redis";
import { z } from "zod";
import { Datenbank } from "./datenbank";
import { fehler } from "./lib/http/errors";
import {
  bestellung,
  type Eingabe,
  ereignis,
} from "./lib/schemas/bestellung";


const ausgabe = bestellung.extend({
  id: ereignis.shape.id,
  erstelltAm: z.iso.datetime(),
  verarbeitetAm: z.iso.datetime().nullable(),
});

function openApi(schema: z.ZodType) {
  return { schema: z.toJSONSchema(schema, { target: "openapi-3.0" }) as SchemaObject };
}

const dokumentation = openApi(ausgabe);
const select = {
  id: true,
  artikel: true,
  menge: true,
  erstelltAm: true,
  verarbeitetAm: true,
};

@Injectable()
export class Bestellungen {
  private readonly cache = createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
  });

  constructor(private readonly db: Datenbank) {}

  onModuleInit() {
    this.cache.on("error", () => Logger.warn(fehler.cache));
    void this.cache.connect().catch(() => Logger.warn(fehler.cache));
  }

  onModuleDestroy() {
    if (this.cache.isOpen) this.cache.destroy();
  }

  auflisten() {
    return this.db.bestellung.findMany({
      select,
      orderBy: { erstelltAm: "desc" },
    });
  }

  erstellen(data: Eingabe) {
    return this.db.bestellung.create({
      data,
      select,
    });
  }

  async lesen(id: string) {
    if (this.cache.isReady) {
      try {
        const wert = await this.cache.get(id);
        if (wert) return ausgabe.parse(JSON.parse(wert));
      } catch {
        Logger.warn(fehler.cache);
      }
    }

    const ergebnis = await this.db.bestellung.findUnique({
      where: { id },
      select,
    });
    if (!ergebnis) throw new HttpException(fehler.fehlt, fehler.fehlt.status);

    // Nur abgeschlossene Bestellungen bleiben unverändert.
    if (ergebnis.verarbeitetAm && this.cache.isReady) {
      await this.cache.setEx(id, 60, JSON.stringify(ergebnis)).catch(() => Logger.warn(fehler.cache));
    }

    return ergebnis;
  }
}

@Controller("bestellungen/api/v1/orders")
export class BestellController {
  constructor(private readonly service: Bestellungen) {}

  @Get()
  @ApiOkResponse(openApi(z.array(ausgabe)))
  auflisten() {
    return this.service.auflisten();
  }

  @Post()
  @ApiBody(openApi(bestellung))
  @ApiCreatedResponse(dokumentation)
  erstellen(@Body() body: unknown) {
    const eingabe = bestellung.safeParse(body);
    if (!eingabe.success) throw new HttpException(fehler.eingabe, fehler.eingabe.status);

    return this.service.erstellen(eingabe.data);
  }

  @Get(":id")
  @ApiParam({
    name: "id",
    format: "uuid",
  })
  @ApiOkResponse(dokumentation)
  lesen(@Param() params: unknown) {
    const eingabe = ereignis.safeParse(params);
    if (!eingabe.success) throw new HttpException(fehler.id, fehler.id.status);

    return this.service.lesen(eingabe.data.id);
  }
}
