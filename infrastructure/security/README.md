# Container-Sicherheitsprüfung

Die gemeinsame Action `.github/actions/audit-image` verwendet Trivy 0.76.2 mit
`aquasecurity/trivy-action@v0.36.0`. Alle Schweregrade und auch noch nicht behobene
Befunde blockieren standardmäßig. Scannerfehler bleiben immer blockierend.
Seit dem 14. Dezember 2026 bleiben die Image-Prüfungen für Next.js-Anwendungen,
WebSocket, Nginx und HAProxy blockierend. Alle anderen Images werden im
Berichtsmodus geprüft: einschließlich Migrationen, Importdienst, Redis,
PostgreSQL und sämtlicher Observability-Dienste. Befunde werden vollständig
angezeigt und gespeichert, verhindern aber keine Veröffentlichung oder
Bereitstellung. Scanner- und Zugriffsfehler bleiben auch dort blockierend.
Dies behebt keine Schwachstellen; es legt fest, welche Befunde einen Release stoppen.

`audit_policy.py` definiert die blockierenden Produktionsdienste anhand exakter
Namen. Nutzt mindestens einer davon ein gemeinsam verwendetes Image, bleibt
seine Prüfung blockierend. Unbekannte zusätzliche Dienste erhalten wie die
übrigen Infrastrukturimages den Berichtsmodus. Die Build- und Deploymentprüfungen
verwenden dieselbe Einteilung. npm-Audits, Funktionstests und Healthchecks
werden dadurch nicht abgeschwächt. Experimentelle VEX-Bewertungen werden nicht
übernommen; die Images werden ungefiltert gescannt.

Die Nginx-Images verwenden seit dieser Änderung Version `1.30.9`; der gemeinsame
Nginx installiert auch das dazu passende Brotli-Modul. Nach Commit und Push
müssen „Infrastruktur – Nginx“ und beide App-Releaseworkflows mit neuen
Versionsnummern und `deploy: true` laufen, damit die drei Produktionsproxies
ersetzt werden. Erst danach „Gemeinsam – Sicherheitsprüfung“ als neuen Lauf
auf dem aktuellen Commit starten. Alte Produktions-Digests bleiben bis zum
Deployment betroffen; ein Re-run eines älteren Commits übernimmt die neue
Audit-Regel nicht.

Vor jedem Scan wird der alte Bericht entfernt. Die Zusammenfassung enthält
höchstens 200.000 UTF-8-Bytes; der vollständige Bericht bleibt im Job-Protokoll
und für 30 Tage als Artefakt erhalten. Artefaktnamen unterscheiden Job,
Laufversuch und Image, damit mehrere Scans in einem Release nicht kollidieren.

Alle App-, Migrations-, Stellenimport-, Nginx-, HAProxy- und Loki-Releases bauen
mit frischem Basisimage ohne Build-Cache und prüfen vor dem Push. Die täglichen
Prüfungen verwenden zusätzlich ein frisches Inventar der tatsächlich laufenden
Produktionsimages. Ein neuer Build ist kein Nachweis über laufende Container.

## Einmalige manuelle Server-Vorbereitung

Die neue Inventarprüfung und die Inventaraufnahme nach Deployments benötigen
einen root-eigenen Exporter. Ein Administrator führt im aktuellen Checkout auf
dem Server einmalig aus; `DEPLOY_BENUTZER` durch den bestehenden CI-Benutzer ersetzen:

```sh
sudo bash infrastructure/security/install-exporter.sh DEPLOY_BENUTZER
sudo /usr/local/lib/projekt-audit/export-audit-images.py
```

Der Installer gewährt ausschließlich diesen argumentlosen Lesebefehl über sudo.
Er überträgt keine Umgebungsvariablen, Secrets oder vollständigen Docker-Specs.
Die bestehenden GitHub-Secrets der Umgebung `Production` werden verwendet.
Der Agent führt diese Server-Befehle nicht aus.

`projekt`, `projekt-edge` und `observability` müssen vollständig laufen.
Während eines Rollouts oder bei fehlenden Tasks schlägt die Inventaraufnahme
fehl und muss nach Abschluss erneut gestartet werden. Tag-Verweise werden
nur aus dem tatsächlichen lokalen Container aufgelöst, nie aus einem inzwischen
veränderten Registry-Tag. Bei verteilten, ungepinnten Tasks ist eine manuelle
Digest-Festlegung erforderlich.

Der tägliche und der manuelle Audit auf dem Default-Branch speichern einen
frischen Snapshot als Artefakt und prüfen jeden Digest genau einmal.
Wiederverwendete Test-/Release-Aufrufe überspringen die Produktionsinventur
standardmäßig, damit neue Sicherheitsreleases unabhängig vom alten
Produktionszustand gebaut werden können. Pull Requests benötigen keine
Produktionszugänge. Es werden keine fremden oder erfundenen Produktions-Digests
als Referenzinventar eingecheckt.

Ein manuell exportiertes Inventar kann lokal geprüft und importiert werden:

```sh
python3 infrastructure/security/image-audit.py \
  --import-export /tmp/deployed-images.txt \
  --inventory /tmp/deployed-images.json
```

`required-services.json` enthält alle Dienste der drei Compose-Dateien. Bei
Änderungen am Dienstbestand muss die Liste mitgeändert werden; Tests prüfen
die Übereinstimmung. Unvollständige Exporte überschreiben kein Inventar.

## Eigene Sicherheitsimages

`build-security-images.yml` baut HAProxy, Redis, Python, Prometheus, cAdvisor,
Tempo, Thanos und vier Exporter. Quellen, Prüfsummen und Basis-Digests stammen
aus den geprüften Buildvorlagen. Go-Abhängigkeiten werden gezielt aktualisiert.
Prometheus behält seine eingebetteten Oberflächen; cAdvisor behält libpfm.
Thanos benötigt zwingend `slicelabels`, damit die Protobuf-Konvertierung mit den
aktualisierten Prometheus-Labels kompatibel bleibt. Seine Patchdateien enthalten
Upstream-Code und Moduländerungen einschließlich der ursprünglichen Lizenzen.

Die Builds führen Upstream-Tests und anschließend isolierte Funktionsprüfungen
aus, etwa OTLP-Schreiben/Lesen bei Tempo und PromQL-Abfragen bei Thanos.
Erst nach abgeschlossenem Trivy-Scan werden die Images bei manuellem Workflow-Aufruf
auf `main` veröffentlicht. Edge bleibt blockierend; die übrigen Sicherheitsimages
verwenden den Berichtsmodus. Pull Requests veröffentlichen nichts.

Die Observability-Compose-Datei wählt die korrigierten Prometheus-, cAdvisor-,
Tempo-, Thanos-, Python- und Exporter-Images aus dieser Build-Matrix aus.
**Zuerst muss „Infrastruktur – Sicherheitsimages bauen“ auf `main` erfolgreich
fertig sein.** Erst danach kann der Observability-Workflow diese Images laden,
integriert testen und bei bestandener Sicherheitsprüfung bereitstellen.
Die ausgewählten Tags sind keine Bestätigung über bereits laufende Container.

Grafana und Alloy verwenden neuere offizielle, per Digest festgelegte Releases.
Auch diese können weiterhin Befunde haben. Die experimentellen Ersatzbuilds
werden wegen offener Sicherheits- und Laufzeitprobleme nicht übernommen.
PostgreSQL bleibt unverändert; ein Datenbankwechsel benötigt einen gesondert
geprüften Sicherungs-/Wiederherstellungsablauf. Für diese drei Dienste gilt die
oben dokumentierte Berichtsregel; Schweregrade und Befundumfang bleiben unverändert.

Der Loki-Releasepfad baut Version 3.6.22 mit dem bestehenden Abbruch-Logpatch.
Anwendungs-Releases bauen ihre Images neu; Laufzeitimages enthalten keine
ungenutzten globalen npm-/Yarn-Installationen. Stellensuche und Import verwenden
nun dieselbe Alpine-Basis in Build und Laufzeit, einschließlich OpenSSL für Prisma.

### Befunde des Produktionslaufs vom 23. November 2026

Der bereitgestellte Lauf prüfte 26 Dienste, gruppiert in 23 Image-Scans.
20 Image-Scans hatten Sicherheitsbefunde; die drei Nginx-Scans waren sauber.
Inventar und npm-Prüfungen bestanden. Details stehen in
[der Auswertung](reports/2026-11-23-produktionsaudit.json).

Ein erneuter Audit desselben laufenden Digests repariert kein Image. Nach einem
sauberen Build muss das jeweilige Image über den vorgesehenen Releaseweg
bereitgestellt werden. Erst der folgende Live-Audit prüft den neuen Stand.
Der Stack-Konfigurationsworkflow bewahrt die bestehenden Edge- und Redis-Images;
diese beiden Dienste benötigen nach erfolgreichem Build ein gezieltes
Image-Update. Für Redis gibt es den unten beschriebenen Workflow; Edge wird
weiterhin manuell aktualisiert. Die Images heißen `projekt-haproxy:3.2.27-projekt.3` und
`projekt-redis:7.4.12-projekt.1` unter `ghcr.io/alexschneider-dev/`.

## Lokale Prüfungen

```sh
python3 -B -m unittest discover -s infrastructure/security/testing -p 'test_*.py'
node --test infrastructure/security/testing/workflows.test.mjs
node --test apps/stellensuche/testing/production-workflows.test.mjs
```

Die Docker-Funktionsprüfungen unter `testing/*-image-smoke.py` benötigen die
jeweils fertig gebauten Images. Sie verwenden synthetische Daten und isolierte
Container ohne Produktionszugänge. Vollständige Hersteller-Builds sind zusätzlich
im neuen CI-Workflow verpflichtend; lokale Tests ersetzen sie nicht.

### Stabiler Thanos-Akzeptanztest

`images/thanos/acceptance-test.patch` richtet den Zeitstempel der Testdaten an
der TSDB-Blockgrenze aus. Dadurch hängt die erwartete Chunk-Größe von 120 Samples
nicht mehr von der Uhrzeit des Builds ab. Der Patch ändert ausschließlich den
Upstream-Test; Laufzeitcode und Sicherheitsprüfung bleiben unverändert.

### Inventarerfassung direkt nach einem Rollout

Die CI-Action wiederholt den Export bei startenden oder auslaufenden Tasks,
einem noch nicht abgeschlossenen Deployment oder einem während des Exports
geänderten Dienst bis zu 13-mal mit zehn Sekunden Abstand (höchstens zwölf
Warteintervalle). Andere Export-, Zugriffs- und Integritätsfehler brechen sofort
ab. Jeder Versuch ersetzt die vorherige Textausgabe; nur ein erfolgreicher,
anschließend vollständig validierter Export wird als Inventar veröffentlicht.
Der vorhandene Server-Exporter muss hierfür nicht neu installiert werden.


### Redis mit geprüftem Digest bereitstellen

1. „Infrastruktur – Sicherheitsimages bauen“ auf `main` erfolgreich abschließen.
   Der Redis-Build erzwingt mindestens `3.5.10-r0` für `libcrypto3` und `libssl3`.
2. „Infrastruktur – Redis prüfen und bereitstellen“ auf `main` starten.
   Der Workflow löst `projekt-redis:7.4.12-projekt.1` einmalig auf, prüft den
   unveränderlichen Digest mit Trivy im Berichtsmodus und übergibt genau diesen Digest
   an die gemeinsame Bereitstellung. Ein später verschobener Tag wird nicht
   erneut aufgelöst. Nach dem Rollout muss das tatsächlich konfigurierte Image
   exakt übereinstimmen; ein Rollback oder abweichender Digest führt zum Fehler.
3. Anschließend „Gemeinsam – Sicherheitsprüfung“ ausführen.

Die Bereitstellung übernimmt ausschließlich Redis und verwendet die Ressourcen,
Volumes, Startparameter und Update-Einstellungen aus `production/compose.swarm.yml`.
Die bestehende CI-Synchronisation aktualisiert das Deployment-Skript automatisch.
Ein manueller `docker service update` ist für Redis damit nicht mehr erforderlich.


### OpenSSL-Sicherheitsstand ab 2. Dezember 2026

Die selbst verwalteten Alpine-Laufzeitimages erzwingen für `libcrypto3` und
`libssl3` mindestens `3.5.10-r0`. Das umfasst beide Anwendungen samt Import,
Migration, WebSocket-Dienst und internen Proxys, den gemeinsamen Nginx,
Redis, Edge, cAdvisor und den Python-Swarm-Exporter. Die entsprechenden
Dev-Images verwenden dieselbe Untergrenze. Ein Paketmirror ohne diese Version
lässt den Build fehlschlagen, statt ein älteres Image zu veröffentlichen.

Nach dem Commit und Push nacheinander bereitstellen:

1. „Infrastruktur – Sicherheitsimages bauen“ auf `main` erfolgreich abschließen.
2. „Infrastruktur – Redis prüfen und bereitstellen“ ausführen.
3. Beide App-Releaseworkflows, den Marketplace-WebSocket-Workflow und
   „Infrastruktur – Nginx“ mit jeweils einer neuen Versionsnummer und
   `deploy: true` ausführen. Die App-Releases bauen ihre Migrationen und
   internen Proxys mit; Stellensuche aktualisiert außerdem den Importdienst.
4. „Infrastruktur – Observability“ mit `deploy: true` ausführen.
5. Edge auf den neu veröffentlichten Digest von
   `ghcr.io/alexschneider-dev/projekt-haproxy:3.2.27-projekt.3` aktualisieren.
6. „Gemeinsam – Sicherheitsprüfung“ ausführen. Maßgeblich sind die tatsächlich
   laufenden Digests. Bei unveränderten Tags insbesondere cAdvisor und den
   Python-Swarm-Exporter kontrollieren und nötigenfalls nach einem erneuten
   Pull ausdrücklich auf den neuen Digest aktualisieren.

Ein bestandener npm-Audit prüft nur JavaScript-Abhängigkeiten; die Systempakete
werden separat durch die Image-Prüfungen gemäß der oben beschriebenen Regel kontrolliert.

### Tempo-Collector und Edge aktualisieren

Tempo `2.10.10-projekt.3` aktualisiert die Collector-Module `configgrpc` und
`confighttp` auf `v1.71.0` gegen `GHSA-vf52-ppm4-c35w`. Dazu werden der
OTLP-Receiver auf `v0.165.0` sowie OTTL und der Filterprozessor auf `v0.163.0`
aktualisiert. Der lokale Kompatibilitätspatch passt Tempos Zugriff auf
`Protocols.HTTP` an und erhält die HTTP-Metadaten für die Authentifizierung.
Der Build prüft zusätzlich das Receiver-Paket; der isolierte Laufzeittest
schreibt und liest einen Trace. Edge erhält die neue
Image-Version `3.2.27-projekt.3` mit OpenSSL ab `3.5.10-r0`. Edge, die Next.js-Apps,
WebSocket und die zugehörigen Proxys verlangen für `busybox`, `busybox-binsh`
und `ssl_client` mindestens `1.37.0-r34` (CVE-2026-38753 und CVE-2026-38754).
Für bestehende Installationen auch beide Apps, WebSocket und den gemeinsamen
Nginx mit neuen Versionen bauen und bereitstellen.

1. Änderungen committen und pushen; „Infrastruktur – Sicherheitsimages bauen“
   auf `main` ausführen. Die Images werden erst nach Funktions- und
   Sicherheitsprüfung veröffentlicht.
2. „Infrastruktur – Observability“ mit `deploy: true` ausführen.
3. Auf dem Server das geprüfte Edge-Image bereitstellen:

   ```bash
   sudo docker pull ghcr.io/alexschneider-dev/projekt-haproxy:3.2.27-projekt.3
   sudo docker service update --with-registry-auth \
     --image ghcr.io/alexschneider-dev/projekt-haproxy:3.2.27-projekt.3 \
     projekt-edge_edge
   ```

4. „Gemeinsam – Sicherheitsprüfung“ erneut starten. Der Lauf erfasst die
   aktuellen Produktions-Digests; ein erneuter Scan des alten Inventars reicht
   nicht aus.

App-Deployments behalten das laufende Edge-Image absichtlich bei. Der neue
Compose-Standardwert ersetzt daher nicht Schritt 3 für bestehende Dienste.
