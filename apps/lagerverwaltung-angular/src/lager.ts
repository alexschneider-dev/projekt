import {
  Injectable,
  computed,
  signal,
} from "@angular/core";
import createClient from "openapi-fetch";
import type {
  components,
  paths,
} from "./api";


export const fehler = {
  anmeldung: "Anmeldung fehlgeschlagen. Bitte die Zugangsdaten prüfen.",
  laden: "Lagerdaten konnten nicht geladen werden. Bitte Spring Boot prüfen.",
  bestand: "Der Bestand reicht für diese Entnahme nicht aus.",
  buchung: "Buchung nicht bestätigt. Bitte vor einem erneuten Versuch den Verlauf prüfen.",
};

@Injectable({ providedIn: "root" })
export class Lager {
  readonly angemeldet = signal(false);
  readonly bestand = signal<components["schemas"]["Bestand"][]>([]);
  readonly buchungen = signal<components["schemas"]["Buchung"][]>([]);
  readonly knapp = computed(() => this.bestand().filter(row => (row.menge ?? 0) < 5).length);
  readonly gesamt = computed(() => this.bestand().reduce((sum, row) => sum + (row.menge ?? 0), 0));
  readonly problem = signal("");
  private zugang = "";
  private abruf = 0;
  private readonly client = createClient<paths>({
    baseUrl: "/lagerverwaltung",
    credentials: "omit",
  });

  constructor() {
    this.client.use({
      onRequest: ({ request }) => {
        request.headers.set("Authorization", this.zugang);
        return request;
      },
    });
  }

  async anmelden(name: string, passwort: string) {
    const bytes = new TextEncoder().encode(name + ":" + passwort);
    this.zugang = "Basic " + btoa(String.fromCharCode(...bytes));
    await this.laden();
    if (!this.angemeldet()) this.zugang = "";
  }

  abmelden() {
    this.abruf++;
    this.zugang = "";
    this.angemeldet.set(false);
    this.bestand.set([]);
    this.buchungen.set([]);
    this.problem.set("");
  }

  async laden() {
    if (!this.zugang) return;
    const nummer = ++this.abruf;
    try {
      const [
        bestand,
        buchungen,
      ] = await Promise.all([
        this.client.GET("/api/v1/bestand"),
        this.client.GET("/api/v1/buchungen"),
      ]);
      if (nummer !== this.abruf) return;
      if (bestand.response.status === 401 || buchungen.response.status === 401) {
        this.abmelden();
        this.problem.set(fehler.anmeldung);
        return;
      }
      if (!bestand.data || !buchungen.data) {
        this.problem.set(fehler.laden);
        return;
      }

      this.bestand.set(bestand.data);
      this.buchungen.set(buchungen.data);
      this.angemeldet.set(true);
      this.problem.set("");
    } catch {
      if (nummer === this.abruf) this.problem.set(fehler.laden);
    }
  }

  async buchen(body: components["schemas"]["Eingabe"]) {
    try {
      const ergebnis = await this.client.POST("/api/v1/buchungen", { body });
      if (ergebnis.response.status === 409) return fehler.bestand;
      if (!ergebnis.data) return fehler.buchung;

      await this.laden();
      return "";
    } catch {
      return fehler.buchung;
    }
  }
}
