# Gemeinsame Anwendungsfunktionen

`@projekt/shared` wird von Marketplace und Stellensuche als lokale
`file:../shared`-Abhängigkeit verwendet. Beide Anwendungen behalten ihre eigenen
Paket- und Lockdateien. Dieses Paket hat keine eigene Laufzeit oder Datenbank.

## Inhalt

- `http/api-error`: `ApiError` und öffentliche Fehlerdetails.
- `http/create-api-error`: Fehler aus zentralen Definitionen erzeugen.
- `http/status`: gemeinsame HTTP-Statuscodes.
- `http/checks`: `createApiChecks` für Body-, Query- und Pfadvalidierung mit Zod.
- `http/fetch-json`: `createFetchJson` für JSON-Anfragen und Fehlerantworten.
- `http/responses`: `successResponse` und `createApiHandler`.
- `query/use-app-mutation`: Mutationen mit Cache-Invalidierung, Rückrufen und
  optionalen Benachrichtigungen.

Die Apps importieren die konfigurierten Prüfungen direkt aus
`@/lib/http/checks`. Weitere Adapter liegen unter `lib/http` und `lib/query`. Diese Adapter liefern Basispfade, Fehlerdefinitionen und
Benachrichtigungen. Prisma-Fehlererkennung, Logging, Rollen, Datenmodelle und
Migrationen gehören weiterhin zur jeweiligen Anwendung.

## Entwicklung und Builds

Die `.npmrc` beider Apps setzt `install-links=true`: npm installiert eine Kopie
des Pakets, deren Peer-Abhängigkeiten aus der jeweiligen App aufgelöst werden.
Das Paket besitzt eine eigene `tsconfig.json` und Entwicklungsabhängigkeiten,
damit der Editor auch den ursprünglichen Quellcode vollständig typisiert.
Nach Änderungen hier im Repository-Hauptordner `npm run setup` ausführen.
Anschließend `npm run check` und die passenden Anwendungstests starten.
`npm run check` prüft zuerst den gemeinsamen Quellcode, danach beide Apps.
Nicht direkt die installierten Dateien in `node_modules` bearbeiten.

Das Paket erzeugt beim Installieren über `prepare` JavaScript unter `dist/`.
Die Laufzeitexporte verwenden diese Ausgabe; TypeScript verwendet weiterhin
die Quelldateien für die Typprüfung. Dadurch können auch Node und Playwright
das installierte Paket ohne TypeScript-Transformation laden. Der Build benötigt
nur Node.js 22.22.2 oder neuer innerhalb der 22er-Reihe.
`npm run check` prüft zusätzlich die nativen `import`- und `require`-Exporte.

Next.js bindet das Paket über `transpilePackages` ein. Docker-Builds
verwenden den zusätzlichen Build-Kontext `shared`; GitHub Actions und die
Entwicklungs-Compose-Dateien konfigurieren ihn bereits. Compose Watch baut bei
Änderungen an diesem Ordner die Entwicklungsanwendung neu.

Manueller Build aus dem Repository-Hauptordner, zum Beispiel:

```sh
docker buildx build --build-context shared=apps/shared -f apps/marketplace/Dockerfile apps/marketplace
```

Für weitere Dockerfiles der Anwendungen denselben zusätzlichen Kontext angeben.
