# Projekt – Anwendungen und Infrastruktur

Dieses Monorepo enthält eigenständige Anwendungen und die gemeinsam genutzte
Infrastruktur. Alle Bereiche werden in einem Git-Repository versioniert.

```text
apps/
  versand/                 Lokale Versandverwaltung mit Python, FastAPI und Alembic
  lagerverwaltung-angular/  Angular-Frontend für die Lagerverwaltung
  bestellungen-nuxt/        Vue-Frontend mit Nuxt für die Bestellverwaltung
  lagerverwaltung/         Lokale Spring-Boot-API mit Java 21, Kafka und Redis
  bestellungen/            Lokale NestJS-API mit Kafka-Worker, Prisma und Redis
  shared/                  Gemeinsame HTTP-, Validierungs- und Mutation-Hilfsfunktionen
  stellensuche/             Next.js, Prisma, Importdienst, Tests und Docker-Builds
  marketplace/              Stuhlkatalog, Verkäuferangebote, Bildimport und eigene Anmeldung
infrastructure/
  nginx/                   Gemeinsamer Proxy für die Anwendungen
  postgres/                Schema-Trennung in einer gemeinsamen Datenbank
  observability/           Grafana, Prometheus, Loki, Tempo, Alloy und Sicherungen
    loki-image/            Quellcode des angepassten Loki-Images
production/                Zentrale Bereitstellung und Betriebsparameter
docs/                     Übergreifende Entwicklungs- und Betriebsanleitungen
```

## Lokaler Bestellablauf über Kafka

Die drei Backends nutzen [einen gemeinsamen Kafka-Broker](infrastructure/kafka/compose.local.yml).
PostgreSQL und Nginx wie in den jeweiligen Anleitungen einrichten. Bei Colima
gegebenenfalls vorher `export DOCKER_CONTEXT=colima` ausführen.

```bash
npm run test:betrieb:bestellablauf
npm run test:lokal:bestellablauf
```

Der Test hinterlässt einen Artikel, zwei Bestellungen und eine Testsendung.
Zum manuellen Ausprobieren im [Lager](https://localhost/lagerverwaltung/docs)
zwei Stück von `TASSE-01` einbuchen, dann in der
[Bestellverwaltung](https://localhost/bestellungen/docs) denselben Artikel
mit der Menge 2 bestellen und die Bestell-ID in der
[Versandliste](https://localhost/versand/api/v1/sendungen) suchen.

1. NestJS veröffentlicht auf `bestellungen.erstellt.v2` die Felder `id`, `artikel` und `menge`.
2. Spring Boot bucht die Menge einmal ab und veröffentlicht auf `lager.freigegeben.v1`
   die `bestellung_id`. Beide Topics verwenden die Bestell-ID als Schlüssel.
3. Der Python-Worker legt eine Sendung im Status `angelegt` an. Weitere Statuswechsel
   erfolgen manuell. Ein Storno bucht den Bestand nicht automatisch zurück.

Die Artikelnummer muss exakt zum Lager passen. Bei unbekanntem Artikel oder
Fehlbestand bleibt die Bestellung ohne Sendung, auch nach einem späteren Zugang.
Die Bestell-API zeigt mit `verarbeitetAm` nur die eigene Kafka-Verarbeitung an.
Der Broker bewahrt Ereignisse 24 Stunden auf. Bereits versendete Ereignisse aus
den alten getrennten Kafka-Volumes werden nicht übernommen.

Jeder Einzelstart startet auch Kafka. Mit `npm run stop:bestellablauf` lassen sich
alle drei Backends und der Broker stoppen. Die Daten bleiben erhalten.

## Lokale Versandverwaltung

Die [FastAPI-Anwendung](apps/versand/README.md) startet mit `npm run dev:versand`
oder `npm run test:betrieb:versand`. Über [Swagger UI](https://localhost/versand/docs)
lassen sich Testsendungen anlegen und Statuswechsel prüfen. Der Worker legt zusätzlich
Sendungen aus den Freigaben der Lagerverwaltung an.

## Lokale Frontends

Die Browseranwendungen laufen ausschließlich lokal über den gemeinsamen Nginx.
Zuerst das jeweilige Backend starten. Ein laufendes Backend kann beim Wechsel
des Frontend-Profils weiterlaufen. Die Profile lassen sich unabhängig kombinieren.

| Oberfläche | Backend starten | Frontend mit automatischem Neuladen | Statischer Test-Build |
| --- | --- | --- | --- |
| [Lager](https://localhost/lager/) | `npm run test:betrieb:lagerverwaltung` | `npm run dev:lagerverwaltung-angular` | `npm run test:betrieb:lagerverwaltung-angular` |
| [Bestellungen](https://localhost/auftraege/) | `npm run test:betrieb:bestellungen` | `npm run dev:bestellungen-nuxt` | `npm run test:betrieb:bestellungen-nuxt` |

Für das Lager den Benutzer `lager` und `LAGER_API_PASSWORT` aus
`apps/lagerverwaltung/.env.local` verwenden. Angular hält den Zugang nur im
Arbeitsspeicher. Nach einem Neuladen ist eine erneute Anmeldung erforderlich.
Weniger als fünf Einheiten gelten als niedriger Bestand. Die Bestellverwaltung
ist lokal ohne Anmeldung erreichbar. Beide Oberflächen laden die gesamten
lokalen Listen und filtern sie im Browser. Offene Kafka-Vorgänge werden alle
drei Sekunden aktualisiert. Eine Bestellung löst keine Lagerbuchung aus.

`npm run stop:lagerverwaltung-angular` und `npm run stop:bestellungen-nuxt`
stoppen die Frontends getrennt. Compose und Dockerfile liegen unter
`infrastructure/frontend/`. Gemeinsame Stile liegen in `apps/shared/styles/`.

### Verträge und Tests

Die Frontends verwenden `openapi-fetch` mit generierten Typen aus der jeweiligen
`openapi.json`. Nach API-Änderungen die laufenden lokalen Verträge mit
`npm run api:lagerverwaltung-angular` und `npm run api:bestellungen-nuxt`
neu einlesen. Angular verwendet den Generator wegen dessen TypeScript-5-Bindung
über einen separaten npm-Aufruf. Die generierten Dateien gehören ins Repository.

Die Browser-Tests erfordern Node.js 22.23, installierte Pakete und Chromium
(bei Bedarf im betreffenden Frontend-Ordner `npx playwright install chromium`).
Bei laufenden Diensten im Repository-Stamm `npm run test:lokal:lagerverwaltung-angular`
und `npm run test:lokal:bestellungen-nuxt` ausführen. Jeder Lauf erzeugt
einen bleibenden Testartikel mit Zugang beziehungsweise eine Testbestellung.

## Lokale Lagerverwaltung

Die [Lagerverwaltung](apps/lagerverwaltung/README.md) startet mit
`npm run dev:lagerverwaltung` oder `npm run test:betrieb:lagerverwaltung`.
Die Java-Anwendung wird ausschließlich lokal betrieben. Maven läuft in Docker.
Ihre Prüfungen laufen unabhängig von den npm-Prüfungen der TypeScript-Anwendungen.

## Lokale Bestellverwaltung

[Einrichtung und Testablauf](apps/bestellungen/README.md) für NestJS und Kafka.
`npm run dev:bestellungen` startet die Entwicklung, `npm run test:betrieb:bestellungen`
den kompilierten Build auf diesem Rechner. Beide Profile verwenden den lokalen
Nginx und PostgreSQL. Die Anwendung wird ausschließlich lokal betrieben.

## Gemeinsame Funktionen

[apps/shared](apps/shared/README.md) enthält das lokale Paket `@projekt/shared`.
Die beiden Next.js-Anwendungen verwenden es für API-Validierung, HTTP-Antworten, `ApiError`,
`fetchJson` und `useAppMutation`. Prisma, Rollen und fachliche Fehler bleiben
in der jeweiligen Anwendung. Nach Änderungen am gemeinsamen Paket aktualisiert
`npm run setup` die installierten Kopien beider Anwendungen.

## Stellensuche entwickeln

Voraussetzung ist Node.js 22 gemäß `apps/stellensuche/package.json`.
Vom Repository-Hauptordner aus:

```bash
npm run setup:stellensuche
npm run dev:stellensuche
```

`setup:stellensuche` installiert die festgelegten Abhängigkeiten der Stellensuche. Die lokale
`.env.local` liegt in `apps/stellensuche`. Alternativ direkt dort arbeiten:

```bash
cd apps/stellensuche
npm ci
npm run dev
```

`npm run check` prüft die TypeScript-Anwendungen und das gemeinsame Paket. `npm run build`
baut standardmäßig den Marketplace. App-spezifische Befehle tragen den App-Namen. Der Hauptordner
selbst benötigt keine installierten Node-Abhängigkeiten. Bei direkten Aufrufen
von Werkzeugen wie `npx prisma` oder `npx playwright` zuerst in den
Anwendungsordner wechseln.

- [Funktionen und Anwendungskonfiguration](apps/stellensuche/README.md)
- [Lokale Entwicklung mit Docker](docs/development-mac.md)
- [Testabläufe](apps/stellensuche/testing/README.md)
- [Produktionsbetrieb](production/README.md)

## Gemeinsame Observability

Der Stack liegt unabhängig vom Anwendungscode in
[infrastructure/observability](infrastructure/observability/README.md).
Seine Node-Tests lassen sich mit `npm run test:observability` ausführen.
Docker-Builds und CI verwenden die neuen Quellpfade; bestehende Dienstnamen,
Volumes, Secrets und Backup-Präfixe bleiben erhalten.

Die vorhandenen Dashboards, Datenbank-Sicherungen und Grafana-Zugriffskontrollen
sind weiterhin für die Stellensuche konfiguriert. Insbesondere erfolgt der
Grafana-Zugang weiterhin über deren Anmeldung. Die Ordnertrennung ersetzt diese
Anbindung nicht automatisch durch eine zentrale Anmeldung.

Weitere Anwendungen können denselben Stack nutzen. Für jede Anwendung einen
eigenen Telemetrie-Dienstnamen, passende Metrikziele und eigene Dashboard-Filter
konfigurieren. Schemas und Zugangsdaten getrennt zuordnen. Die gemeinsame PostgreSQL-Datenbank
bleibt bestehen; die Sicherung umfasst alle Schemas.

## Gemeinsame Datenbank

Jede Anwendung erhält ein eigenes PostgreSQL-Schema und einen eigenen
Datenbankbenutzer innerhalb derselben Datenbank. Die Stellensuche verwendet
`stellensuche` und `stellensuche_app`. Einrichtung, Bestandsumzug und Prüfung
sind in [der Datenbankanleitung](infrastructure/postgres/README.md) beschrieben.
Der Bestandsumzug auf dem Server ist ein gesonderter manueller Wartungsschritt.

## Weitere Anwendung hinzufügen

Eine neue Anwendung erhält einen eigenen Ordner unter `apps/`, beispielsweise
`apps/verwaltung`, mit eigener `package.json`, Lockdatei, Konfiguration, Tests
und Dockerfile. Das kann auch eine NestJS-Anwendung sein. Installation und Builds
werden im jeweiligen Anwendungsordner ausgeführt; es gibt bewusst keinen
übergreifenden npm-Workspace und keine gemeinsame Abhängigkeitsauflösung.

Gemeinsame Bibliotheken erst bei tatsächlichem Bedarf unter `packages/` ergänzen.
Die anwendungsspezifischen Komponenten und Datenmodelle bleiben in ihrer Anwendung.

`production/compose.swarm.yml` bleibt die maßgebliche Quelle für die Betriebsparameter
der bestehenden Bereitstellung. Der Monitoring-Stack hat seine eigene
`infrastructure/observability/compose.swarm.yml`. Neue Anwendungen erhalten eigene
Dienste und Build-/Deployment-Abläufe. Die Anwendungen erhalten getrennte Release-Workflows. Der Marketplace verwendet
`marketplace-deploy.yml`; der gemeinsame Nginx wird unabhängig
über `infrastructure-nginx.yml` bereitgestellt.

## Marktplatz

Die neue Anwendung liegt unter [apps/marketplace](apps/marketplace/README.md).
Sie verwendet eigene Pakete, das Schema `marketplace` und standardmäßig den
URL-Pfad `/marketplace`. Die Root-Befehle `dev`, `build` und `start` wählen den Marketplace.
Die Stellensuche ist über `/stellensuche` erreichbar. [Betriebsintegration und URL-Aufteilung](docs/marketplace-betrieb.md).

### Anwendungen vom Repository-Hauptordner aus

Jede TypeScript-Anwendung hat ihre eigene `package.json` und Lockdatei. `npm run dev`,
`npm run build` und `npm start` wählen den Marketplace. Für eine explizite Auswahl:
`npm run dev:marketplace` oder `npm run dev:stellensuche`; entsprechend gibt es
`build:APP`, `start:APP`, `check:APP` und `test:APP`.
`npm test` prüft Stellensuche, Marketplace und die Bestell-API.
Die Docker-Anwendungen werden aus dem Repository-Hauptverzeichnis jeweils in einem
eigenen Terminal gestartet:

```bash
npm run dev:services:stellensuche
npm run dev:services:marketplace
```

Beide Befehle starten das jeweilige Docker-Startskript und anschließend Compose Watch.
Die Terminals bleiben dafür geöffnet. Die gemeinsame PostgreSQL-Infrastruktur und
der gemeinsame Nginx werden weiterhin separat gestartet; die Datenbankschemas und
die lokalen `.env.local`-Dateien müssen bereits eingerichtet sein.
