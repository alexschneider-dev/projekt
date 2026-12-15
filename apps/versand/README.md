# Versandverwaltung mit FastAPI

Die lokale Python-Anwendung verwaltet pro Bestell-ID genau eine Sendung.
Sie führt keine echten Lieferungen aus. Der Zugang ist lokal ohne Anmeldung
möglich. Nur Testdaten verwenden.

## Start

Docker Compose, die lokale [PostgreSQL-Umgebung](../../infrastructure/postgres/README.md)
und der [Nginx für localhost](../../infrastructure/nginx/README.md) mit
vertrauenswürdigem Zertifikat müssen eingerichtet sein. Das Startskript nutzt bei
fehlendem Standard-Socket einen laufenden lokalen Colima-Kontext, sofern kein
anderer Docker-Zugang gewählt wurde.

| Befehl im Repository-Stamm | Wirkung |
| --- | --- |
| `npm run dev:versand` | Startet Uvicorn mit automatischem Neuladen bei Python-Änderungen unter `versand/`. |
| `npm run test:betrieb:versand` | Startet das gebaute Image ohne Quellcode-Mount oder Entwicklungswerkzeuge wie pytest. |
| `npm run check:versand` | Führt Ruff und pytest im isolierten Entwicklungsimage mit SQLite aus. |
| `npm run test:lokal:versand` | Prüft mit Python 3 und curl die laufende API über HTTPS und hinterlässt eine Testsendung. |
| `npm run stop:versand` | Stoppt beide Profile. Die gemeinsame Datenbank und der Proxy bleiben aktiv. |

Beide Profile teilen sich das Schema `versand` und die PostgreSQL-Rolle
`versand_app`. Beim ersten Start erzeugt das Skript das Passwort in der
ignorierten Datei `.env.local`. Diese Datei lokal aufbewahren. Vor dem Start
der API führt der Anwendungsbenutzer die Alembic-Migrationen aus.

Ein separater Python-Worker empfängt `lager.freigegeben.v1` im
[lokalen Bestellablauf](../../README.md#lokaler-bestellablauf-über-kafka).
Er bestätigt gültige Nachrichten erst nach dem Datenbank-Commit. Bei erneuter
Zustellung bleibt die vorhandene Sendung samt Status unverändert.
Nach Änderungen am Worker das Entwicklungsprofil neu starten.

## Eine Sendung ausprobieren

1. [Swagger UI](https://localhost/versand/docs) öffnen. Bei
   `POST /versand/api/v1/sendungen` auf „Try it out“ klicken und eine
   Bestell-ID im UUID-Format angeben.

   ```json
   {
     "bestellung_id": "39a04f7d-ac34-4397-96f2-f14cd83dc959"
   }
   ```

2. Die zurückgegebene Sendungs-ID für `GET` und `PATCH` unter
   `/versand/api/v1/sendungen/{sendung_id}` verwenden.
   Mit `{"status":"versendet"}` versenden, danach mit
   `{"status":"zugestellt"}` abschließen. Alternativ kann eine angelegte
   Sendung mit `{"status":"storniert"}` storniert werden.
3. Über `GET /versand/api/v1/sendungen` nach Status filtern und mit `limit`
   und `offset` durch die Ergebnisse blättern.

Die Bestell-ID ist eine externe Referenz. Die API prüft das UUID-Format und die
Eindeutigkeit, ohne die NestJS-API oder deren Tabellen abzufragen. Auch nach einer
Stornierung bleibt die Bestell-ID belegt. Bei doppelten Bestellungen oder
unzulässigen Statuswechseln antwortet die API mit HTTP 409. Eine bedingte
SQL-Aktualisierung verhindert konkurrierende Übergänge aus demselben Status.

[OpenAPI](https://localhost/versand/openapi.json) und
[Zustandsprüfung](https://localhost/versand/health) sind ebenfalls lokal erreichbar.
SQLAlchemy und psycopg stellen die Verbindung zu PostgreSQL her. Die Python-Pakete
sind in `uv.lock` festgelegt. npm liefert die statischen Swagger-Dateien für den
Offlinebetrieb. Zum Prüfen im Anwendungsordner dienen `uv audit`, `npm audit`
und `npm run audit:dependencies`.
