# Stellenimport

Der Import liest vor jedem Durchlauf die aktiven Suchgruppen aus der
PostgreSQL-Tabelle `JobGroup` und lädt die kombinierten Suchseiten per HTTP.
Ohne aktive Kombination sendet er keine Suchanfragen.

„Semantische Treffer importieren“ ist pro Konto standardmäßig aus und gilt ab
dem nächsten manuellen oder geplanten Lauf für alle Kombinationen. Nur eindeutige
StepStone-Empfehlungen (`semantic`) werden übersprungen. Haupttreffer, regionale
Treffer und unklare Zuordnungen bleiben erhalten. Bei konsistenten Portalzahlen
endet der Abruf, sobald alle Haupt- und Regionaltreffer erfasst sind. Die
Gesamtzahlen beziehen sich weiterhin auf das Portal. „Letzte Abrufe“ zeigt
Main, Regional und Semantic für die gesamte Suche einschließlich übersprungener
Empfehlungen. Unbekannt ist der Rest der Gesamtzahl. Ohne plausible Zähler
ist die Aufteilung nur bei vollständig vorliegenden Trefferlisten verfügbar. Der Schalter löscht keine Stellen.

Der Import berechnet die Seitenzahl aus Trefferzahl und Seitengröße. Fehlen
Metadaten, wertet er die sichtbare Trefferzahl und die Seitennavigation aus.
Ohne Navigation gilt eine einzelne Seite nur bei exakt passender Linkzahl als vollständig.
Unlesbare Seiten, falsche Seiten, wiederholte Ergebnisse oder mehr als 1.000 Seiten
beenden die betroffene Gruppe. Bereits erfasste Seiten bleiben gespeichert.
Danach folgt die nächste Gruppe. Der gesamte Lauf bleibt als fehlgeschlagen markiert.

## Kombinierte Suche

Unter „Suchgruppen“ können alle Benutzer zwei Arten von Gruppen anlegen.
Eine große Gruppe erhält einen Namen und eine StepStone-Ergebnis-URL mit den
gewünschten Filtern. Eine kleine Gruppe enthält den genauen Suchtext, etwa
`+Java +Spring +Boot`. Beim Start kombiniert der Import jede aktive kleine
Gruppe mit jeder aktiven großen Gruppe desselben Kontos. Wird eine Seite
vollständig deaktiviert, gibt es keine Kombinationen.

Die Vorlage kann einen Beispielbegriff enthalten. Der Import ersetzt ihn im
Pfad und im Parameter `q`, behält Ortsangaben wie `/in-ulm`, den Homeoffice-Pfad
und Filter wie `radius` oder `fre` bei und steuert `page` selbst. Der Schalter
„Neueste zuerst“ setzt zentral `orderByField=date` für alle Kombinationen
des Kontos. Ausgeschaltet entfällt dieser Parameter auch bei sortierten Vorlagen.
Die Tabelle „Letzte Abrufe“ zeigt je Kombination den letzten gespeicherten
Abruf mit Zeitpunkt in Berliner Zeit, Treffern, Seiten und Vollständigkeit.
Unter den Gruppen stehen die neuesten Abrufe zuerst. Ab der Migration
`20261215180000_combination_request_url` speichert der Import die vollständige
URL der ersten Seite mit den beim Abruf verwendeten Filtern. Bei älteren
Einträgen erscheint der Link erst nach einem erneuten Abruf. Auch deaktivierte Kombinationen behalten
ihren letzten Stand. Treffer können in mehreren Kombinationen vorkommen.
Die Zahl der neu gespeicherten Stellen gilt für den gesamten Durchlauf.

Vor der Umstellung den alten Importdienst beenden und die Migrationen anwenden.
`20261215160000_combined_search_results` legt die Tabelle für die Abrufe an.
Sie füllt sich ab dem nächsten Durchlauf mit dem aktualisierten Importdienst.
`20261215170000_remove_single_searches` entfernt die Einzel-URLs samt ihren
Abrufständen. Gespeicherte Stellen und bestehende Gruppen bleiben erhalten.

Die Migration `20261216140000_listing_matches` vor dem Aktualisieren von
Anwendung und Importdienst anwenden. Der Import speichert pro Stelle jede
gefundene Kombination aus Suchbereich und Suchbegriff einmal. Frühere
Zuordnungen zu großen Gruppen bleiben erhalten. Die kleine Gruppe wird
bei einem erneuten Fund ergänzt. Bei zwei gesetzten Gruppenfiltern muss
genau diese Kombination die Stelle gefunden haben.

„Archivieren“ deaktiviert eine kleine Gruppe und blendet sie in der regulären
Liste und den letzten Abrufen aus. Der nächste Suchlauf überspringt sie.
Im Stellenfilter bleibt sie als „archiviert“ auswählbar. Im Archiv lässt
sie sich als inaktive Gruppe wiederherstellen. Archivierte Gruppen zählen
zum Kontingent. Ein CSV-Import lässt ihren Zustand unverändert.

Neue Stellen speichern alle großen Gruppen, über die sie gefunden werden.
Deaktivierte Bereiche bleiben zum Filtern früherer Funde verfügbar.
Beim Wiederfund einer Bestandsstelle ergänzt der Import fehlende Suchbereiche
und fehlende Datumsangaben. Andere Bestandsstellen bleiben unverändert.
Liefert etwa die Suche für Ulm und die für Baden-Württemberg dieselbe Anzeige,
erscheint sie unter „Große Gruppe“ in beiden Filtern und in der Gesamtliste nur
einmal. Maßgeblich sind die Treffer der jeweiligen StepStone-Vorlage einschließlich
ihres Suchradius. Gruppennamen allein lösen keine geografische Zuordnung aus.
Der Import liest Veröffentlichungs- und Ablaufzeitpunkt aus den
zugehörigen StepStone-Daten, sofern eindeutig vorhanden. In „Stellen“ lassen
sich Status, Bereich, Suchbegriff, Trefferart und Zeitraum kombinieren.
Die Trefferart wird pro Stelle und Suchkombination gespeichert. Ein Wiederfund
mit eindeutiger Kategorie aktualisiert genau diese Zuordnung. Ohne Kategorie
bleibt eine bekannte Zuordnung erhalten. „Unbekannt“ umfasst Treffer ohne
Klassifizierung und bei fehlender Begriffsauswahl auch Stellen ohne Zuordnung
im gewählten Bereich. Die Liste zeigt jede Stelle pro Auswahl nur einmal.
Die separate Sortierung nach
Fund oder Veröffentlichung ändert keine Importparameter. Undatierte Stellen
stehen bei Veröffentlichungssortierung zuletzt und fehlen bei Zeitfiltern.

## Kleine Gruppen per CSV

Unter „Suchgruppen“ können Super-Admins eine UTF-8-CSV mit einer Spalte importieren.
Die erste Zeile „Suchgruppe“ ist optional. Neue Einträge sind aktiv.
Alternativ den gesamten Tab „StepStone Suchgruppen“ als CSV herunterladen.
Der Import liest dort nur die Zeilen unter „Kleine Gruppen · Suchbegriffe“
und übernimmt für neue Gruppen die Auswahl in der Spalte „Aktiv“.

Groß- und Kleinschreibung sowie zusätzliche Leerzeichen zählen beim Vergleich
nicht. Bei doppelten Einträgen in der Datei gilt die erste Zeile.
Bestehende Gruppen desselben Kontos behalten ihren Namen und ihren Aktivstatus.
Der Import prüft die ganze Datei vor dem Speichern (maximal 2 MB, 10.000
Suchgruppen, 200 Zeichen pro Suchbegriff). Der Upload startet keinen Suchlauf.

## Start

Befehle im Projektverzeichnis ausführen. Die Next.js-Umgebungsdateien werden
auch für den Import geladen. `DATABASE_URL` muss auf die gewünschte PostgreSQL-
Datenbank zeigen. Zuerst die Migration anwenden und den Prisma-Client erzeugen:

```bash
npx prisma migrate deploy
npx prisma generate
```

## Kontingente

Reguläre Konten dürfen eine große und eine kleine Gruppe sowie insgesamt
100 Stellen speichern. Auch inaktive Gruppen und Stellen mit jedem Status
zählen mit. Die Anwendung sichert die Grenzen durch Datenbanksperren ab.
Super-Admins sind von diesen Kontingenten ausgenommen.

## Import ausführen

Einmaliger Import:

```bash
npm run jobs:import
```

Fortlaufender Import zu den pro Benutzer gespeicherten täglichen Suchzeiten:

```bash
npm run jobs:watch
```

Auf „Suchgruppen“ fordert „Alle Suchgruppen jetzt durchsuchen“ zusätzlich einen
Durchlauf an. Die API speichert den Auftrag in `JobImportState`; der laufende
Importdienst prüft im Leerlauf alle fünf Sekunden auf neue Aufträge. Wiederholte
Anfragen während eines angeforderten oder laufenden Imports werden zusammengefasst.
Die Oberfläche zeigt den Status und lädt nach Abschluss die Trefferzahlen neu.
Während eines laufenden Imports beendet „Suche stoppen“ den gesamten aktuellen
Durchlauf dieses Benutzers. Der Dienst prüft den Auftrag jede Sekunde und bricht
auch laufende HTTP-Abrufe sowie Wartepausen ab. Bereits gespeicherte Stellen bleiben
erhalten; die aktuelle Suchgruppe erhält einen unvollständigen Teilstand. Die
Oberfläche fragt bei ausstehendem Stopp jede Sekunde nach dem Status.

Beim Start und im Leerlauf prüft der Dienst, ob noch als laufend markierte
Importe vorhanden sind. Nur bei freier PostgreSQL-Importsperre schließt er
sie als fehlgeschlagen oder bei vorliegendem Stoppwunsch als gestoppt ab.
Die Stoppaktion prüft dies für das angemeldete Konto auch direkt. Bereits
gespeicherte Treffer, vorgemerkte Aufträge und Termine bleiben erhalten.
Bei einem verwaisten Lauf ist die Zahl neuer Treffer unbekannt.
Die gespeicherte tägliche Suchzeit bleibt aktiv; der Stopp-Button deaktiviert keine Suchgruppen.
Dafür ist die Migration `20261115230000_import_stop` erforderlich.

Ohne laufenden Importdienst bleibt der Auftrag vorgemerkt. Nach einem Neustart
übernimmt der Importdienst vorgemerkte Aufträge und fällige Termine. Ein bereits begonnener automatischer Lauf wird nicht erneut gestartet.
Die neue Tabelle muss vor dem Update von Next.js und Importdienst migriert werden.

Ohne gespeicherte Suchzeit oder manuellen Auftrag startet kein Durchlauf. Alle Anfragen laufen nacheinander mit
5–10 Sekunden Abstand. Bei HTTP 429 und Serverfehlern folgen höchstens zwei
Wiederholungen. `Retry-After` wird beachtet; ohne verwertbare Angabe wird
zunehmend länger gewartet. HTTP 403 bricht den Durchlauf ab. Weiterleitungen
werden nicht automatisch verfolgt. Bei einer Zeitüberschreitung (60 Sekunden je
Abruf einschließlich Antwortinhalt) wird diese Suchgruppe sofort beendet, ohne
weitere Wiederholung oder Abruf späterer Seiten. Danach folgt die nächste Gruppe.

Pro Kombination werden der letzte Abrufzeitpunkt, die gemeldete Gesamttrefferzahl,
die Gesamtseitenzahl, vollständig erfasste Seiten und die Anzahl eindeutiger
Links dieses Durchlaufs gespeichert. Ein Timeout auf Seite 7 kann beispielsweise
„6 von 11 Seiten, 150 von 266 Treffern erfasst – Unvollständig“ ergeben. Bereits
bekannte Links zählen zu den erfassten Treffern; die Zahl neuer Datenbankeinträge
wird separat im Importstatus geführt. Scheitert bereits Seite 1, sind die
Gesamtzahlen unbekannt.

Bereits gespeicherte Stellen bleiben erhalten. Ein Durchlauf mit unvollständigen
Gruppen bleibt als fehlgeschlagen gekennzeichnet. Ein neuer Durchlauf beginnt
wieder bei Seite 1 und erfolgt im nächsten Intervall oder auf manuelle Anforderung.
Der Importdienst lässt sich mit Strg+C beenden.

Suchaufträge und Stellenanzeigen werden über Prisma verwaltet, mit demselben
Schema wie in Next.js. Der Container erzeugt seinen Prisma Client beim Build.
Nur die PostgreSQL-Advisory-Sperre verwendet eine feste `pg`-Verbindung, damit
sie unabhängig vom Prisma-Verbindungspool während des gesamten Imports hält.
Sie verhindert überlappende Durchläufe, auch bei mehreren Prozessen. Bei Verbindungsverlust
endet der Prozess. Ein Import, der länger als eine Stunde braucht, wird nicht
parallel erneut gestartet; danach gilt mindestens eine Minute Pause.

Vor jedem Einfügen werden vorhandene URLs pro Ergebnisseite abgefragt.
Tracking-Parameter und Fragmente der Anzeigen-URLs werden entfernt. Ein
Unique-Index und Prisma `createMany` mit `skipDuplicates` verhindern zusätzliche Duplikate.
Bei verändertem Titel im Link erkennt der Import dieselbe StepStone-Anzeigen-ID
am Ende des Pfads. Der bisherige Link, Fundzeitpunkt, Bewerbungsstatus und
bereits gespeicherte Datumsangaben bleiben erhalten. Nur neue Stellen zählen
als neu eingefügt. Bereits gespeicherte Seiten bleiben bei einem
späteren Fehler erhalten; ein erneuter Durchlauf ergänzt fehlende Links.

Auf „Suchgruppen“ schaltet „Deaktivieren“ eine Suchgruppe auf inaktiv;
„Aktivieren“ nimmt sie wieder in künftige Importe auf. Der Zustand bleibt beim
Neuladen erhalten. Gespeicherte Stellen und die Werte des letzten
Abrufs bleiben unverändert. Ein bereits gestarteter Abruf wird nicht abgebrochen.

Nach Anmeldung ist die Liste über „Stellen“ im internen Bereich erreichbar.
Alle Stellen, Suchgruppen, Stellenstatus und Importzustände gehören direkt einem
Benutzer. Auch Super-Admins sehen nur ihre eigenen Daten. Der automatische Import
verarbeitet alle aktiven Benutzer nacheinander; ein manueller Auftrag betrifft
ausschließlich den anfordernden Benutzer.
Die TanStack-Tabelle zeigt Stellenlinks absteigend nach Fundzeitpunkt und ID,
mit höchstens 100 Einträgen pro Seite. Die Datenbank liefert nur die jeweilige
Seite; `?page=2` hält die Auswahl beim Neuladen und in der Browserhistorie fest. PostgreSQL selbst
hat keine feste Zeilenreihenfolge; die Abfrage sorgt für neue Funde oben.
Die Liste aktualisiert sich beim erneuten Laden der Seite.

## Container

Der Docker-Build verwendet das Ziel `jobs` in `services/Dockerfile` und startet
Node direkt als Benutzer `node`. Ein zusätzlicher Cron-Dienst ist nicht nötig.
Die Suchgruppen werden zur Laufzeit aus PostgreSQL gelesen.

Lokaler Start nach Anwendung der Migration auf die lokale Datenbank, aus dem
Projektverzeichnis mit `POSTGRES_PASSWORD` in `.env.local`:

```bash
docker compose --env-file .env.local -f services/development/scripts/compose.dev.yml --profile jobs up -d --build jobs
docker compose --env-file .env.local -f services/development/scripts/compose.dev.yml logs -f jobs
```

Das Profil `jobs` ist optional, damit normale Entwicklungsstarts keine externen
Suchabrufe auslösen. Ohne Container bleibt `npm run jobs:watch` verfügbar.

In Produktion definiert `production/compose.swarm.yml` den Service `jobs` mit
einer Replik, 256 MB Speicherlimit und Neustart nach einem Prozessabbruch.
Worker-Updates verwenden `stop-first`; Next.js behält `start-first`. Die
PostgreSQL-Sperre bleibt als zusätzliche Absicherung aktiv.

Der bestehende Next.js-Workflow baut auch `projekt-jobs` mit derselben Version.
Nach erfolgreicher Migration und Next.js-Bereitstellung wird der Importservice
bereitgestellt. Beim Start prüft er gespeicherte Termine und manuelle Aufträge.
Der Laufzeit-Resolver übernimmt automatisch das aktuelle Datenbank-Secret und
die Startscript-Config von Next.js, sofern kein eigener `jobs`-Eintrag existiert.
Login- und Redis-Secrets werden nicht in den Importcontainer eingebunden.
Eine zusätzliche Env-Datei für die Secret-Vorbereitung ist nicht nötig.

Auch `deploy-stack.sh` berücksichtigt den Importservice. Beim ersten Anlegen
verwendet es das zur laufenden Next.js-Version passende Import-Image; dieses
muss zuvor gebaut und veröffentlicht worden sein. Spätere Stack-Updates
behalten das tatsächlich laufende Import-Image bei. Einzelne Updates sind
mit `deploy.sh jobs VERSION` möglich. Sämtliche Betriebsparameter kommen aus
Compose; `runtime.json` ergänzt nur Laufzeitwerte und Secret-/Config-Einbindungen.

## Prüfung

Importfehler und der Start sowie Abschluss jeder Suchgruppe erscheinen im
Containerprotokoll. Fehler enthalten die Arbeitsphase, Suchgruppentitel (`searchTitle`) und Seite,
soweit diese bekannt sind, sowie HTTP-Status oder Netzwerk-/Prisma-Fehlercodes.
Ungefilterte Fehlermeldungen und Verbindungsadressen werden nicht ausgegeben.
In Produktion: `docker service logs projekt_jobs --since 1h --tail 100 --timestamps`.

```bash
node --test testing/jobs.test.mjs
npm run test:db
npm run test:jobs:db
npm run test:e2e
npm run check
```

Die Unit-Tests verwenden HTML-Beispiele und eine simulierte Datenbankverbindung.
Die Integrationstests verwenden ausschließlich die fest konfigurierte lokale
Testdatenbank auf Port 55432. Sie prüfen echte Prisma-Abfragen, Suchlistenänderungen,
Pagination, ergänzte Bestandsstellen, Sortierung und die Sperre zwischen zwei
Datenbankverbindungen; ihre Datenänderungen werden zurückgerollt. Browsertests
prüfen Zugriffsschutz und die Reihenfolge der Links. Diese automatischen Tests
senden keine Anfragen an die Jobbörse.

## Migration auf Benutzerzuordnung

Vor dem Start der neuen Anwendung und des neuen Importdienstes die Migrationen
anwenden. `20261115210000_user_ownership` ersetzt das Zwischenmodell `Customer`
durch direkte Benutzerzuordnung und erhält die Bestandsdaten. Next.js und
Importdienst müssen gemeinsam auf die neue Version aktualisiert werden. Vor der
Migration den alten Importdienst beenden. Weitere Benutzer erst anlegen, wenn
alle alten Anwendungsinstanzen ersetzt sind. Für Next.js bleibt `start-first`
unverändert.

Auf „Dashboard“ legt jeder Benutzer seine tägliche Suchzeit fest. Sie gilt in
Europe/Berlin einschließlich Sommer- und Winterzeit. Ohne Uhrzeit gibt es keinen
automatischen Import – für USER und SUPER_ADMIN gleichermaßen. Leeren und Speichern
deaktiviert die Automatik; ein laufender Import wird über „Suche stoppen“ beendet.
Die Migration `20261117110000_user_import_schedule` lässt alle bisherigen Konten
zunächst ohne Suchzeit. Next.js und Jobs erst nach der Migration bereitstellen.

`nextScheduledAt` wird in PostgreSQL gespeichert. Der Dienst prüft alle fünf Sekunden
auf fällige Termine und manuelle Aufträge. Ein Neustart setzt den Zeitplan nicht zurück.
Nach Ausfall wird ein überfälliger Termin einmal nachgeholt, keine Serie verpasster Tage.
Bei anderen laufenden Importen verschiebt sich der tatsächliche Start. Ein begonnener
Termin wird auch bei Fehler oder Stopp erst am nächsten lokalen Kalendertag wiederholt.
Manuelle Läufe verschieben zukünftige Termine nicht; ein gleichzeitig fälliger Termin
wird mit dem manuellen Auftrag zusammengefasst. `jobs:import` verarbeitet einmal die
aktuell fälligen Termine und manuellen Aufträge.

Bei der Zeitumstellung wird eine fehlende Uhrzeit (etwa 02:30 Uhr) zur nächsten gültigen
Minute ausgeführt (03:00 Uhr). Eine doppelt vorkommende Uhrzeit läuft nur einmal.
Bei HTTP 403/429 pausiert der Dienst weiterhin 24 Stunden.

## Verfügbarkeit manuell prüfen

Nach der Migration `20261215120000_job_availability` verarbeitet der laufende
Importdienst (`npm run jobs:watch`) auch Prüfaufträge. Auf „Stellen“ erfasst
„Alle Pending-Stellen prüfen“ einmalig die IDs aller eigenen Pending-Stellen.
Filter und Seitenzahl spielen dabei keine Rolle. Später hinzugefügte Stellen
kommen beim nächsten manuellen Start an die Reihe. Der Dienst speichert den
Fortschritt nach jeder Stelle und setzt offene Aufträge nach einem Neustart fort.
Pro Benutzer ist ein Start pro Kalendertag in Europe/Berlin möglich. Die nächste
Freigabe ist um Mitternacht, auch nach einem Stopp oder einer Sperre durch
StepStone. Ein Stopp erhält bisherige Änderungen. Laufende Prüfungen können
über Mitternacht hinaus weiterlaufen und verhindern parallele Starts.
Ohne offene Stellen wird kein Tageskontingent verbraucht.

Vor jedem Abruf wartet der Dienst zufällig fünf bis zehn Sekunden. Suchaufträge
haben zwischen den Abrufen Vorrang. Prüfung und Suche teilen die Importsperre,
die Wiederholungen mit `Retry-After` und die 24-stündige Dienstpause bei HTTP 403
oder anhaltendem HTTP 429. Der betroffene Prüfauftrag endet in diesem Fall.
HTTP 404 und 410 sowie eindeutige Ablaufhinweise in Seitentitel oder Hauptüberschrift
führen zu „Ausgelaufen“, sofern die Stelle weiterhin auf „Pending“ steht.
Unklare Antworten, Weiterleitungen und Zeitüberschreitungen ändern den Status nicht.
