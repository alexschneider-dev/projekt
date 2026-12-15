# Lokale Lagerverwaltung

Die eigenständige Java-21-Anwendung läuft ausschließlich auf dem lokalen Rechner.
Sie hat keine Anbindung an Swarm oder die Deployment-Pipeline. Sie verarbeitet Bestellungen im
[lokalen Bestellablauf](../../README.md#lokaler-bestellablauf-über-kafka).

## Starten und wechseln

Die lokale [PostgreSQL-Umgebung](../../infrastructure/postgres/README.md) und
der lokale [Nginx](../../infrastructure/nginx/README.md) müssen eingerichtet sein.
Docker Compose, Bash, OpenSSL und das vertrauenswürdige localhost-Zertifikat werden
vorausgesetzt. Für die Startskripte ist keine lokale Maven-Installation erforderlich.

Im Repository-Stamm stehen folgende Befehle bereit.

| Befehl | Wirkung |
| --- | --- |
| `npm run dev:lagerverwaltung` | Startet Spring Boot mit Maven. Änderungen unter `src/main` lösen einen Neustart aus. |
| `npm run test:betrieb:lagerverwaltung` | Führt den Maven-Build mit Unit-Tests aus und startet das fertige JAR unter Java 21 ohne Quellcode-Mount. |
| `npm run test:lokal:lagerverwaltung` | Prüft das laufende Profil mit Node.js 22.23 über HTTPS. Legt einen Testartikel mit zwei Buchungen und Endbestand null an. |
| `npm run stop:lagerverwaltung` | Stoppt die Lagerverwaltung einschließlich Redis. Gemeinsame Dienste und persistente Daten bleiben erhalten. |

Die Profile verwenden dieselben lokalen Daten. Der Start des einen Profils stoppt
die API des anderen. Das interne Compose-Profil `bau` dient der JAR-Erstellung.
Der erste Start lädt die benötigten Images und Maven-Abhängigkeiten.

## Erste Buchung

1. [Swagger UI](https://localhost/lagerverwaltung/docs) öffnen und auf „Authorize“ klicken.
2. Als Benutzer `lager` und als Passwort den Wert von `LAGER_API_PASSWORT` aus
   `apps/lagerverwaltung/.env.local` verwenden. Das Startskript erzeugt die Datei beim
   ersten Start mit eingeschränkten Rechten. Lokal aufbewahren und nicht teilen.
3. Über `POST /api/v1/buchungen` einen Zugang buchen.

   ```json
   {
     "artikel": "TASSE-01",
     "richtung": "ZUGANG",
     "menge": 5
   }
   ```

4. Über `GET /api/v1/bestand/TASSE-01` den aktuellen Bestand abfragen.
   Für eine Entnahme im selben POST die Richtung `ENTNAHME` verwenden.
   Bei unzureichendem Bestand antwortet die API mit HTTP 409.
5. Über `GET /api/v1/buchungen/{id}` die Buchung abfragen. Sobald der Kafka-Consumer
   das Ereignis bestätigt hat, enthält `verarbeitetAm` einen Zeitstempel.

Alle API-Pfade liegen unter `https://localhost/lagerverwaltung`.
Der [OpenAPI-Vertrag](https://localhost/lagerverwaltung/openapi) und die
[Zustandsprüfung](https://localhost/lagerverwaltung/actuator/health) sind lokal frei
erreichbar. Spring Security schützt Buchungen, Bestände und
[Actuator-Metriken](https://localhost/lagerverwaltung/actuator/metrics) mit HTTP Basic.
Micrometer zählt verarbeitete Buchungen unter `lager.buchungen.verarbeitet`.

## Daten und Zustellung

Das gemeinsame PostgreSQL verwendet das Schema `lagerverwaltung` und die Rolle
`lagerverwaltung_app`. Flyway verwaltet Migrationen, Hibernate prüft das Modell.
Die Bestandsänderung und die Buchung liegen in einer Transaktion. Eine bedingte
SQL-Aktualisierung verhindert Überbuchungen bei parallelen Entnahmen.

Spring Kafka versendet die Buchungs-ID mit der Artikelnummer als Schlüssel an
`lager.buchungen.v1`. Bis zur Versandbestätigung bleibt die Buchung offen.
Eine erneute Zustellung setzt den Verarbeitungszeitpunkt nur einmal. Der Consumer
ändert den Bestand nicht erneut. Kafka läuft lokal mit einer Replik und 24 Stunden
Aufbewahrung. Redis speichert ausschließlich abgeschlossene Buchungen für 60 Sekunden.

Die Tabelle `bestellabwicklung` hält je Bestell-ID die Entscheidung fest.
Ohne Buchungs-ID liegt ein Fehlbestand vor. Bei Erfolg werden Entnahme, Buchung
und offene Versandfreigabe zusammen gespeichert. Bis zur Kafka-Bestätigung
versucht der Dienst die Freigabe erneut zu senden.

## Java-Tests

Mit Java 21, Maven und lokalem Docker in diesem Verzeichnis ausführen.

```bash
mvn -Dtest=LagerTest,LagerIT test
```

Der Mockito-Test prüft den Fehlbestand. Der separate JUnit-Test mit Testcontainers
prüft konkurrierende Entnahmen und doppelte Zustellung in einem temporären PostgreSQL.
Für Colima bei Bedarf vor dem Test den Docker-Kontext übernehmen.

```bash
export DOCKER_HOST="$(docker context inspect --format '{{.Endpoints.docker.Host}}')"
export TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker
```
