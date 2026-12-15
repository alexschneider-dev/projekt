export const JOB_ERRORS = {
  schedule: "Die Uhrzeit für die automatische Suche ist ungültig.",
  user: "Für den Stellenimport ist eine Benutzer-ID erforderlich.",
  database: "DATABASE_URL fehlt.",
  metadata: "Die Seitenangaben fehlen oder sind ungültig. Die Suchgruppe bleibt unvollständig.",
  links: "Die Ergebnisseite enthält keine erkennbaren Stellenlinks.",
  pagination: "Die gelieferte Seite entspricht nicht der angeforderten Seite oder wiederholt bereits gelesene Ergebnisse.",
  response: "Die Suchseite konnte nicht abgerufen werden.",
  redirect: "Die Suchseite antwortet mit einer Weiterleitung. Der Import folgt ihr nicht automatisch.",
  blocked: "Der Zugriff wurde gesperrt. Der Durchlauf wird abgebrochen.",
  stopped: "Der Stellenimport wurde auf Benutzerwunsch gestoppt.",
  timeout: "Das Zeitlimit beim Abrufen der Suchseite wurde überschritten.",
  partial: "Nicht alle Suchgruppen konnten abgeschlossen werden. Bereits gespeicherte Stellen bleiben erhalten.",
  failed: "Der Stellenimport ist fehlgeschlagen.",
};

export const JOB_STOPPED_CODE = "IMPORT_STOPPED";
