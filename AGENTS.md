# Projekt-Guidelines

Diese Regeln gelten für Änderungen im gesamten Projekt. Neue ausdrückliche
Anweisungen des Nutzers haben Vorrang.

## Repository-Struktur

- Anwendungen liegen getrennt unter `apps/`; die bestehende Next.js-Anwendung liegt
  unter `apps/stellensuche/`. Anwendungspfade wie `app/`, `components/`, `lib/`,
  `scripts/` und `testing/` in diesen Regeln beziehen sich auf diesen Ordner.
- Der gemeinsame Nginx liegt unter `infrastructure/nginx/`, nicht in einer Anwendung.
- Gemeinsam betriebene Infrastruktur liegt unter `infrastructure/`; der
  Observability-Stack einschließlich Loki-Image unter `infrastructure/observability/`.
- `production/` und `.github/` liegen weiterhin an der Repository-Wurzel.
- Anwendungen behalten eigene Paket- und Lockdateien. Direkte npm-/npx-Aufrufe
  im jeweiligen Anwendungsordner ausführen; die Root-Skripte bieten explizite App-Namen; `dev`, `build` und `start`
  wählen standardmäßig den Marketplace. Gemeinsame Prüfungen erfassen beide Apps. Neue Anwendungen unabhängig bauen und bereitstellen.

## Datenbanktrennung zwischen Anwendungen

- Eine gemeinsame PostgreSQL-Datenbank verwenden; jede Anwendung erhält ein eigenes
  Schema und einen eigenen Datenbankbenutzer ohne Rechte auf fremde Anwendungsschemas.
- Stellensuche: Schema `stellensuche`, Benutzer `stellensuche_app`. Next.js und der
  zugehörige Importdienst teilen diesen Zugang. Keine Administratorzugänge in Anwendungen.
- Prisma-Modelle und Migrationen gehören zur jeweiligen Anwendung. Die URL der
  Stellensuche enthält `schema=stellensuche`; PostgreSQL erzwingt die Zugriffsgrenzen.
- Einrichtung und Bestandsumzug liegen unter `infrastructure/postgres/`.

## Sprache

- Im gesamten Projekt Deutsch verwenden: für Benutzeroberflächen, Meldungen,
  Fehlertexte, Kommentare, Dokumentation und die Kommunikation mit dem Nutzer.
- Technische Bezeichner, API-Namen und vorgegebene Begriffe von Bibliotheken
  unverändert lassen, wenn sie für die technische Kompatibilität nötig sind.
- Die eigenen Nachrichten des Nutzers nebenbei sprachlich korrigieren, damit er
  sein Deutsch verbessert. Diese Präferenz gilt für alle Chats zu diesem Projekt.
  Bei sprachlichen Fehlern eine kurze, natürlich formulierte Korrektur ergänzen,
  ohne die Bedeutung zu verändern. Bei Bedarf eine knappe Erklärung hinzufügen.
  Korrekte Nachrichten nicht unnötig umformulieren; zitierte Logs, Code und
  fremde Texte nicht als Sprachfehler des Nutzers behandeln. Die eigentliche
  Aufgabe weiterhin bearbeiten und durch die Sprachhilfe nicht unterbrechen.

## Benennung

- Namen und lokale Pfade externer Referenzprojekte nicht in Projektdateien,
  Dokumentation oder Benutzeroberflächen übernehmen.

## Komponenten und Styles

- Ansichten und wiederverwendbare UI-Bausteine in `components/` auslagern.
- `app/**/page.tsx` und Layouts auf Routing, serverseitige Zugriffsprüfung und
  Zusammensetzung der Komponenten beschränken.
- Wiederverwendbare Formularelemente und Buttons zentral in `components/ui/` halten.
- Tailwind für das Styling verwenden; Klassen zentral in den jeweiligen
  wiederverwendbaren Komponenten über `className` definieren.
- Vorhandene Tailwind-Utilities gegenüber gleichwertigen Arbitrary Properties
  bevorzugen, etwa `wrap-anywhere` statt `[overflow-wrap:anywhere]`.
- Gemeinsame Seitenlayouts, etwa `<main>` mit Breite, Abständen und responsiven
  Regeln, in `components/ui/page/` mit `BodyWrapper`, `PageWrapper` und
  `SectionWrapper` kapseln. Seiten verwenden diese
  Komponenten, statt Layout-Markup und Styling zu wiederholen.
- Layout-Unterschiede über klar benannte Komponenten-Varianten steuern.
- CSS-Module sind optional und keine Vorgabe. Inline-Styles sind bei Bedarf
  innerhalb der gekapselten Komponenten erlaubt. Globale Design-Tokens bleiben
  in `app/globals.css`.
- Zusammengehörige Formularlogik bei Bedarf in eigene Hooks auslagern.
- Gemeinsame HTML-Grundstile wie die Darstellung von `h1` zentral in
  `app/globals.css` unter `@layer base` definieren, statt Klassen zu wiederholen.
- Links über `AppLink` und Navigationen über `Navigation` aus `components/ui/`
  zusammensetzen. Unterschiede über benannte Varianten steuern; gemeinsame
  Link- und Navigationsklassen nicht auf einzelnen Seiten duplizieren.
- Absätze, Beschreibungen und Hinweistexte über `Text` aus `components/ui/text.tsx`
  darstellen. Für unterschiedliche Zwecke die benannten Varianten verwenden;
  Textgröße, Farbe und wiederkehrende Abstände nicht in Ansichten wiederholen.
  Für Text innerhalb einer Zeile `as="span"` verwenden.
- Feldfehler über `FormMessage` aus `components/ui/form.tsx` ausgeben.
  `FormLabel` und `FormControl` übernehmen die Verknüpfung mit dem Eingabefeld.
  Allgemeine Formularfehler außerhalb eines Feldes über `FieldError` ausgeben.
- Bei UI-Änderungen auch benachbarte Ansichten auf wiederholte Textstile und
  Layoutmuster prüfen. Vorhandene UI-Bausteine erweitern oder gemeinsam genutzte
  Muster auslagern; für einzelne HTML-Tags ohne gemeinsamen Stil oder Verhalten
  keine zusätzlichen Komponenten anlegen.
- Interne Seitenrouten zentral in `lib/constants/routes.ts` pflegen und über
  `ROUTES` verwenden, auch für Weiterleitungen und Authentifizierungsziele.
  Keine fest eingetragenen Routen in Links oder Navigationsaufrufen verteilen.

## Formulare und Validierung

- Formulare mit React Hook Form und `zodResolver` umsetzen.
- Das gemeinsame shadcn-Formularmuster aus `components/ui/form.tsx` verwenden:
  `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl` und `FormMessage`.
  In Formularansichten weder `register()` noch `Controller` direkt verwenden.
  `FormField` kapselt den internen React-Hook-Form-Controller; Eingaben erhalten
  dessen Eigenschaften über `{...field}` im `render`-Callback.
- Das native `<form>` innerhalb von `Form` übernimmt das Absenden; die Logik
  bleibt bei Bedarf in einem eigenen Hook mit `useForm` und `zodResolver`.
- Zod-Schemas in `lib/schemas/` nach Fachbereich auslagern und TypeScript-Typen
  daraus ableiten.
- Frontend und Server verwenden dasselbe Schema, wenn dieselben Eingaben geprüft
  werden. Serverseitige Validierung bleibt verpflichtend.
- Feldfehler am jeweiligen Eingabefeld anzeigen und barrierefrei verknüpfen.
- Formularzustand und Absende-Status über React Hook Form verwalten.

## Datenbank- und Antworttypen

- Datenbankbezogene TypeScript-Typen soweit möglich aus den generierten
  Prisma-Typen oder den tatsächlichen Prisma-Abfrageergebnissen ableiten.
  Datenbankfelder und ihre Typen nicht manuell in parallelen Typdefinitionen
  wiederholen.
- API-Antworttypen möglichst aus den Rückgabewerten der zuständigen Funktionen
  ableiten, etwa mit `Awaited<ReturnType<typeof listJobs>>`. Teiltypen daraus
  über indizierte Zugriffe ableiten, etwa `JobsPageResult["items"][number]`.
  Reine Typimporte verwenden, damit kein Servercode in Client-Bundles gelangt.
- Zirkuläre Typableitungen vermeiden: Eine Funktion darf ihren Rückgabetyp
  nicht aus einem Typ beziehen, der wiederum per `ReturnType` aus dieser
  Funktion abgeleitet wird. Bei expliziten Rückgabetypen Datenbankanteile über
  eine gemeinsam verwendete Prisma-Select-Definition und `Prisma.*GetPayload`
  ableiten; zusätzliche Antwortmetadaten separat typisieren.
- Eigene Typen nur für zusätzliche Informationen definieren, die sich nicht
  sinnvoll aus Prisma oder vorhandenen Rückgabewerten ableiten lassen, etwa
  das Aktionsergebnis `created`. Eingabetypen weiterhin aus Zod-Schemas ableiten.

## Abhängigkeiten und Sicherheitsprüfung

- Die shadcn-Komponenten liegen als Quellcode im Projekt. Die `shadcn`-CLI nicht
  als dauerhafte Projektabhängigkeit installieren; sie würde derzeit die
  anfällige `deepmerge`-Abhängigkeit einbringen. Benötigte CSS-Varianten lokal
  in `app/globals.css` halten, ohne Import aus dem CLI-Paket.
- Nach Änderungen an Abhängigkeiten sowohl `npm audit` als auch die
  Lockdatei-Prüfung `npm run audit:dependencies` ausführen.

## Formatierung

- Anweisungen nach zusammengehörigen Arbeitsschritten gruppieren, etwa Daten
  laden, Zugriffsrechte prüfen, eine Antwort erzeugen, Header setzen und das
  Ergebnis zurückgeben. Zwischen solchen Gruppen genau eine Leerzeile setzen;
  innerhalb einer Gruppe keine Leerzeilen einfügen. Zusammengehörige Prüfungen
  oder aufeinanderfolgende Aufrufe am selben Objekt bleiben jeweils zusammen.
  Die Gruppierung richtet sich nach dem Zweck der Anweisungen, nicht allein
  nach ihrer Syntax. Diese Regel im gesamten Projekt anwenden.
- In API-Funktionen insbesondere Pfadparameter, Query-Parameter, Body,
  abgeleitete Steuerwerte, Berechtigungsprüfung und Antwort als getrennte
  fachliche Gruppen behandeln. Zwischen diesen Gruppen genau eine Leerzeile
  setzen. Der Parse-Aufruf und sein unmittelbar folgendes `if (!result.ok)`
  bleiben zusammen; ebenso Rollenprüfung und zugehöriger früher Rückgabepfad.
  Eine abgeleitete Variable wie `includeInactive` steht als eigene Gruppe vor
  dem bedingten Berechtigungsblock. Vor der abschließenden Antwort steht eine
  weitere Leerzeile.
- In jeder Quelldatei nach dem letzten Import genau zwei Leerzeilen vor dem
  folgenden Code setzen, etwa vor der ersten Funktion, Konstante oder
  Typdefinition. Das gilt auch, wenn dort zunächst ein Kommentar steht.
- Funktionsparameter und Aufrufargumente innerhalb von `()` bei bis zu fünf
  Einträgen in einer Zeile schreiben, sofern die gesamte Signatur oder der
  Aufruf kurz und gut lesbar bleibt, etwa `!hasRole(session.user.role, SUPER_ADMIN)`.
  Bei langen Zeilen auch mit höchstens fünf Parametern oder Argumenten umbrechen;
  dabei Generics und Rückgabetypen in die Beurteilung der Zeilenlänge einbeziehen.
  Als Richtwert gelten 120 Zeichen pro Zeile. Einzelne lange Zeichenketten
  werden dafür nicht aufgeteilt.
  Bei mehr als fünf Einträgen immer umbrechen. Bei einem Umbruch jeden Parameter
  bzw. jedes Argument auf eine eigene Zeile setzen und die schließende Klammer
  auf eine eigene Zeile stellen. Der Rückgabetyp folgt direkt auf diese Klammer.
  Enthaltene Objekte, Arrays und Funktionskörper behalten ihre eigenen
  Formatierungsregeln.
- Bei mehr als einem Eintrag jeden Eintrag auf eine eigene Zeile setzen. Das gilt
  für Objekte und Typdefinitionen,
  Destrukturierungen, benannte Imports/Exports und Arrays sowie JSX-Props.
  Auch kurze Ausdrücke nicht in eine Zeile zusammenziehen. Die schließende
  Klammer steht bei solchen mehrzeiligen Ausdrücken auf einer eigenen Zeile.
- Diese Regel auch auf bestehenden Code anwenden, der im Rahmen einer Änderung
  bearbeitet wird.
- JSX-Tags mit mehreren Props immer mehrzeilig schreiben: genau ein Prop bzw.
  Spread-Attribut pro Zeile, auch wenn alle Props in eine kurze Zeile passen würden.
- Die schließende Klammer `>` bzw. `/>` dann in eine eigene Zeile setzen.
- Bei höchstens einer Eigenschaft dürfen kurze Inhalte einzeilig bleiben,
  etwa `<h1>Projekt</h1>` oder `<AppLink href={ROUTES.login}>Anmelden</AppLink>`.
  Längere Inhalte wie „Interner Bereich“ und Absatztexte auf eigene Zeilen
  zwischen öffnendem und schließendem Tag schreiben. Der öffnende Tag darf
  dabei mit einer Eigenschaft einzeilig bleiben. Ab zwei Eigenschaften steht
  weiterhin jede Eigenschaft auf einer eigenen Zeile.
- Auch bestehende Komponenten, die im Rahmen einer Änderung bearbeitet werden,
  nach dieser Regel formatieren.

```tsx
<FormField
  id="email"
  label="E-Mail"
  name="email"
  type="email"
  autoComplete="username"
  required
  maxLength={254}
  disabled={busy}
/>
```

## Login, Rollen und Navigation

- NextAuth für Login mit E-Mail und Passwort verwenden; kein Better Auth.
- Interne Rollen: `USER` und `SUPER_ADMIN`. `ADMIN` ist entfernt.
- Rollenwerte über die direkt exportierten Konstanten `USER` und
  `SUPER_ADMIN` aus `lib/auth/roles.ts` verwenden.
  Rollen externer Dienste separat zentral definieren und importieren, etwa
  `GRAFANA_ROLES` aus `lib/observability/roles.ts`.
- Kein separates Kundenmodell: Stellen, Suchgruppen, Stellenstatus und Importstatus
  gehören direkt zu einem Benutzer (`userId`).
- Stellen, Suchgruppen, Stellenstatus, CSV-Abgleiche und Importstatus immer auf die
  Benutzer-ID aus der serverseitig geprüften Session begrenzen. Eine vom Client
  gesendete Benutzer-ID darf diese Zuordnung nicht bestimmen. Auch `SUPER_ADMIN`
  sieht in der Stellenverwaltung nur die eigenen Daten.
- Öffentliche Registrierung über Resend mit E-Mail-Bestätigung; neue Konten erhalten
  ausschließlich `USER`. Tokens nur gehasht und befristet speichern. Rate Limits
  serverseitig und instanzübergreifend in PostgreSQL durchsetzen.
- `USER` darf höchstens eine Suchgruppe und 100 Stellen insgesamt speichern.
  Deaktivierte Gruppen und Stellen mit jedem Status zählen mit. API, CLI und Import
  verwenden gemeinsame, gegen parallele Schreibzugriffe abgesicherte Prüfungen.
  `SUPER_ADMIN` ist von diesen Kontingenten ausgenommen.
- `USER` darf alle Benutzerfunktionen verwenden. Grafana und Observability bleiben
  ausschließlich `SUPER_ADMIN` vorbehalten.
- Zugriffsrechte serverseitig prüfen; ausgeblendete UI ersetzt keine Autorisierung.
- API-Zugriffsrechte zentral mit `requireRole` aus `lib/auth/api-guard.ts` prüfen.
  Das Ergebnis als `apiGate` verwenden und bei `!apiGate.ok` dessen `response`
  zurückgeben. Die Rollenprüfung berücksichtigt die interne Rollenhierarchie.
- Geschützte Seiten und Layouts verwenden ebenfalls `requireRole` und `apiGate`.
  Bei verweigertem Zugriff `redirectAfterAccessDenied(apiGate.response)` aus
  `lib/auth/access.ts` aufrufen: ohne Anmeldung zur Login-Seite, bei fehlenden
  Rechten zur Homepage. Session- und Rollenprüfungen nicht erneut implementieren.
- Die Homepage bleibt öffentlich. Gäste sehen Anmeldung und Registrierung,
  angemeldete Benutzer ausschließlich den Link zum internen Bereich.
- Angemeldete Benutzer beim direkten Aufruf von Login und Registrierung
  serverseitig zur Homepage weiterleiten.
- Keine automatische Weiterleitung zum Dashboard. Nach erfolgreichem Login zur
  Homepage navigieren; der interne Bereich bleibt über einen Link erreichbar.

## API-Kommunikation und zentrale Fehler

- Vorhandene Komponenten und Hilfsfunktionen zuerst suchen und wiederverwenden.
  Bei ausdrücklich vorgegebenen Referenzprojekten die passenden vorhandenen
  Muster übernehmen und an dieses Projekt anpassen.
- Für JSON-API-Kommunikation `fetchJson` aus `lib/http/fetch-json.ts` verwenden;
  die HTTP-Methode über die Optionen angeben.
- Eigene API-Routen mit `apiHandler` und `successResponse` aus `lib/http`
  implementieren. NextAuth behält seinen eigenen Authentifizierungsablauf.
- HTTP-Statuscodes in der Anwendung über `HTTP_STATUS` aus `lib/http/status.ts`
  verwenden, auch in zentralen Fehlerdefinitionen und für erfolgreiche Antworten.
  `HTTP_STATUS` wird zusätzlich über `lib/http/errors` exportiert.
- Body, Query und Pfadparameter serverseitig mit `checkApiRequest`,
  `checkApiQuery` und `checkApiParams` sowie den zentralen Zod-Schemas prüfen.
- Fehler zentral nach Fachbereich in `lib/http/errors/` definieren, jeweils mit
  `status`, `code` und `message`. Passende Definitionen wiederverwenden statt
  Fehlermeldungen in Services, Hooks oder Komponenten zu duplizieren.
- Keine fest eingetragenen Fehlertexte an Verwendungsstellen: Das gilt auch
  für `throw new Error(...)`, `console.error(...)`, Skripte und Zod-Validierung.
  Dort zentrale Fehlerdefinitionen verwenden; dynamischen Kontext getrennt
  übergeben oder über eine zentrale Meldungsfunktion einsetzen.
- Eigenständig ausführbare Werkzeuge und Produktionsskripte halten ihre Fehler
  in einem eigenen `errors/`-Ordner innerhalb des jeweiligen Pakets, damit keine
  Abhängigkeit von der Anwendungslaufzeit entsteht.
- Beabsichtigte API-Fehler mit `throw createApiError(...)` auslösen.
  `apiHandler` und `errorResponse` übernehmen die einheitliche Fehlerantwort
  einschließlich allgemeiner Prisma-Fehler. Interne Fehlerdetails nicht an
  den Client weitergeben.

## Produktionsbereitstellung

- Niemals selbst SSH verwenden oder SSH-Verbindungen zum Server aufbauen.
- Den Nutzer niemals nach SSH-Zugängen, SSH-Zielen oder einer Freigabe für
  SSH-Zugriffe fragen. Benötigte Server-Befehle zur manuellen Ausführung
  bereitstellen; ausschließlich vom Nutzer bereitgestellte Ergebnisse auswerten.
- `production/compose.swarm.yml` ist die maßgebliche Quelle für Betriebsparameter,
  insbesondere Ressourcen, Replikate und Update-Strategien.
- `runtime.json` ergänzt nur Umgebungsvariablen und Secret-/Config-Einbindungen;
  keine Deployment-Einstellungen darin pflegen. Beide Deployment-Wege müssen
  diese Trennung durchsetzen.
- Für Next.js `start-first` beibehalten; keine Umstellung auf `stop-first` ohne
  ausdrücklichen Auftrag des Nutzers.

## Automatische Stellensuche

- Eine tägliche Suchzeit pro Benutzer in Europe/Berlin speichern. Ohne gespeicherte
  Uhrzeit keine automatische Suche, auch nicht für SUPER_ADMIN. Manuelle Aufträge
  bleiben möglich. Termine persistent speichern; Neustarts dürfen keinen zusätzlichen
  automatischen Lauf auslösen. Sommer- und Winterzeit berücksichtigen.
