# Bestellverwaltung auf dem lokalen Rechner

Die Anwendung bleibt im bestehenden Monorepo und läuft ausschließlich lokal.
Es gibt kein Deployment auf den Server, keine Anbindung an Docker Swarm oder
die Deployment-Pipeline und keine Cloud-Abhängigkeit. Das Lernziel ist ein
nachvollziehbarer asynchroner Bestellablauf mit NestJS und Kafka.

## Start

Voraussetzungen sind Docker mit Compose, Bash, OpenSSL, die eingerichtete
[lokale PostgreSQL-Umgebung](../../infrastructure/postgres/README.md) und
der [lokale Nginx](../../infrastructure/nginx/README.md) mit gebautem
Entwicklungsimage und vertrauenswürdigem Zertifikat für localhost.
Für die Prüfungen auf dem Host wird Node.js 22.23 mit npm verwendet.

Im Repository-Stamm jeweils den gewünschten Befehl ausführen.

| Befehl | Wirkung |
| --- | --- |
| `npm run dev:bestellungen` | Startet API und Worker im Watch-Modus mit eingebundenem Quellcode. |
| `npm run test:betrieb:bestellungen` | Baut TypeScript und startet API und Worker mit `NODE_ENV=production` ohne Watch-Modus. |
| `npm run stop:bestellungen` | Entfernt die lokalen Container der Bestellverwaltung. PostgreSQL, Nginx und das Kafka-Volume bleiben erhalten. |
| `npm run setup:bestellungen` | Installiert die Pakete für lokale Prüfungen außerhalb der Container. |
| `npm run check:bestellungen` | Generiert Prisma, prüft die Typen und führt die Unit-Tests aus. |
| `npm run test:lokal:bestellungen` | Prüft das laufende Profil über HTTPS und legt eine bleibende Testbestellung an. |

Die Profile `dev` und `test` teilen sich Daten, Kafka, Redis und dieselbe URL.
Das Startskript stoppt beim Wechsel die jeweils andere API und den zugehörigen
Worker. Änderungen an Paketen oder Migrationen erfordern einen erneuten Start.
Beide Profile verwenden den gleichen lokalen Proxy ohne HTTP-Cache für API-Antworten.
Nur der Proxy macht die Anwendung auf localhost erreichbar.
Die API hat noch keine Anmeldung. Ausschließlich Testdaten verwenden.

## Erste Bestellung

1. [Swagger UI](https://localhost/bestellungen/docs) öffnen.
2. Bei `POST /bestellungen/api/v1/orders` auf „Try it out“ klicken und das Beispiel absenden.

   ```json
   {
     "artikel": "Tasse",
     "menge": 2
   }
   ```

3. Die zurückgegebene `id` bei `GET /bestellungen/api/v1/orders/{id}` einsetzen.
   Sobald der Worker das Ereignis verarbeitet hat, enthält `verarbeitetAm` einen Zeitstempel.

Der [OpenAPI-Vertrag](https://localhost/bestellungen/openapi.json) beschreibt die REST-API.
React, Angular oder andere Frontends können unabhängig entwickelt werden.
Lokale Browser-Clients auf localhost und 127.0.0.1 sind per CORS zugelassen.
Für spätere Frontends ist ein aus OpenAPI generierter Client vorgesehen.

## Daten und Verarbeitung

Beim ersten Start erzeugt das Skript ein zufälliges Passwort in der ignorierten
Datei `.env.local` mit eingeschränkten Dateirechten. Diese Datei aufbewahren.
Eine bereits bestehende Rolle erhält beim Start kein neues Passwort.
Die Einrichtung nutzt das gemeinsame SQL-Skript unter `infrastructure/postgres`.
Prisma, API und Worker verwenden ausschließlich `bestellungen_app` im Schema
`bestellungen` der gemeinsamen lokalen PostgreSQL-Datenbank.

Die API speichert pro Bestellung genau einen Versandauftrag in derselben Zeile.
Der Worker liest offene Aufträge und veröffentlicht die ID als Schlüssel sowie
ID, Artikel und Menge im Kafka-Topic `bestellungen.erstellt.v2`. Erst nach der Bestätigung
setzt er `gesendetAm`. Bei einem Ausfall zwischen Versand und Datenbankänderung
kann ein Ereignis mehrfach eintreffen. Die Consumer Group
`bestellungen-verarbeitung-v1` setzt `verarbeitetAm` nur beim ersten Mal.
Redis speichert abgeschlossene Bestellungen für 60 Sekunden.

Der lokale Kafka-Broker läuft im KRaft-Modus mit einer Replik und 24 Stunden
Aufbewahrungszeit. Nach längeren Ausfällen können bereits versendete, noch
unverarbeitete Ereignisse ablaufen. Die Lagerverwaltung verarbeitet
die Bestellung in einer eigenen Consumer Group im [lokalen Bestellablauf](../../README.md#lokaler-bestellablauf-über-kafka).

## Weitere Ausbauschritte

Geplant sind Authentifizierung und Rollen, ein typisierter API-Client und
separate Frontends. Für Metriken und Traces soll die gemeinsame Observability-
Infrastruktur wiederverwendet werden. Die lokale Anwendung sendet bisher
keine Daten an die produktive Plattform.
