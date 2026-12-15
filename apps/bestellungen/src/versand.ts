import {
  Injectable,
  Logger,
} from "@nestjs/common";
import {
  Kafka,
  Partitioners,
} from "kafkajs";
import { Datenbank } from "./datenbank";
import { fehler } from "./lib/http/errors";
import { ereignis } from "./lib/schemas/bestellung";


const topic = "bestellungen.erstellt.v2";

@Injectable()
export class Versand {
  private readonly kafka = new Kafka({
    clientId: "bestellungen",
    brokers: [process.env.KAFKA_BROKER ?? "localhost:9092"],
  });
  private readonly producer = this.kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner });
  private readonly consumer = this.kafka.consumer({ groupId: "bestellungen-verarbeitung-v1" });
  private timer?: NodeJS.Timeout;
  private lauf?: Promise<void>;

  constructor(private readonly db: Datenbank) {}

  async onApplicationBootstrap() {
    const admin = this.kafka.admin();
    await admin.connect();
    try {
      await admin.createTopics({ topics: [{ topic }] });
    } finally {
      await admin.disconnect();
    }

    await this.producer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic,
      fromBeginning: true,
    });
    await this.consumer.run({ eachMessage: ({ message }) => this.verarbeiten(message.value) });

    this.timer = setInterval(() => {
      if (this.lauf) return;
      this.lauf = this.senden()
        .catch(() => Logger.warn(fehler.versand))
        .finally(() => { this.lauf = undefined; });
    }, 1000);
  }

  async senden() {
    // Die Bestellung selbst hält den Versandauftrag bis zur Bestätigung durch Kafka fest.
    const offen = await this.db.bestellung.findMany({
      where: { gesendetAm: null },
      orderBy: { erstelltAm: "asc" },
      select: {
        id: true,
        artikel: true,
        menge: true,
      },
      take: 50,
    });
    if (!offen.length) return;

    await this.producer.send({
      topic,
      messages: offen.map((daten) => ({
        key: daten.id,
        value: JSON.stringify(daten),
      })),
    });

    await this.db.bestellung.updateMany({
      where: { id: { in: offen.map(({ id }) => id) } },
      data: { gesendetAm: new Date() },
    });
  }

  async verarbeiten(value: Buffer | null) {
    let daten: unknown;
    try {
      daten = JSON.parse(value?.toString() ?? "null");
    } catch {
      return Logger.warn(fehler.ereignis);
    }

    const ergebnis = ereignis.safeParse(daten);
    if (!ergebnis.success) return Logger.warn(fehler.ereignis);

    // Eine erneute Zustellung darf den ersten Verarbeitungszeitpunkt nicht ändern.
    await this.db.bestellung.updateMany({
      where: {
        id: ergebnis.data.id,
        verarbeitetAm: null,
      },
      data: { verarbeitetAm: new Date() },
    });
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.lauf;
    await this.consumer.disconnect();
    await this.producer.disconnect();
  }
}
