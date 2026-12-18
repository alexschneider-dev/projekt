import { HTTP_STATUS } from "../status";
import type { ApiErrorDefinition } from "./types";


export const ERROR_JOBS = {
  DELETE_BUSY: {
    status: HTTP_STATUS.CONFLICT,
    code: "JOB_DELETE_BUSY",
    message: "Bitte warte, bis die Suche oder die Verfügbarkeitsprüfung abgeschlossen ist, oder stoppe sie vor dem Löschen.",
  },
  INVALID_SECTION: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOB_SECTION",
    message: "Bitte wähle eine gültige Trefferart.",
  },
  INVALID_SORT: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOB_SORT",
    message: "Bitte wähle eine gültige Sortierung.",
  },
  INVALID_PERIOD: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOB_PERIOD",
    message: "Bitte wähle einen gültigen Veröffentlichungszeitraum.",
  },
  AVAILABILITY_STATUS: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_AVAILABILITY_STATUS",
    message: "Der Stand der Verfügbarkeitsprüfung konnte nicht geladen werden.",
  },
  AVAILABILITY_BLOCKED: {
    status: HTTP_STATUS.TOO_MANY_REQUESTS,
    code: "JOB_AVAILABILITY_BLOCKED",
    message: "StepStone hat den Zugriff eingeschränkt. Die Prüfung wurde abgebrochen. Versuche es später erneut.",
  },
  INVALID_SCHEDULE: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOB_SCHEDULE",
    message: "Bitte gib eine gültige Uhrzeit im Format HH:MM ein.",
  },
  SCHEDULE_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_SCHEDULE_FAILED",
    message: "Die Uhrzeit konnte nicht gespeichert werden.",
  },
  SEARCH_LIMIT: {
    status: HTTP_STATUS.CONFLICT,
    code: "SEARCH_LIMIT",
    message: "Dein Konto erlaubt eine große und eine kleine Gruppe. Auch inaktive Gruppen zählen mit.",
  },
  IMPORT_STATUS_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_IMPORT_STATUS_FAILED",
    message: "Der Importstatus konnte nicht geladen werden.",
  },
  IMPORT_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_IMPORT_FAILED",
    message: "Der letzte Import ist fehlgeschlagen. Bereits gespeicherte Stellen bleiben erhalten.",
  },
  GROUP_CSV_CONTENT: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_GROUP_CSV",
    message: "Bitte eine UTF-8-CSV mit einer kleinen Suchgruppe pro Zeile (maximal 200 Zeichen) oder das Blatt „StepStone Suchgruppen“ hochladen.",
  },
  GROUP_CSV_LIMIT: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "GROUP_CSV_LIMIT",
    message: "Die CSV darf höchstens 10.000 kleine Suchgruppen enthalten.",
  },
  CSV_FILE: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOBS_CSV_FILE",
    message: "Bitte wähle eine nicht leere CSV-Datei mit höchstens 2 MB aus.",
  },
  CSV_CONTENT: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOBS_CSV_CONTENT",
    message: "Die CSV muss pro Zeile genau einen gültigen Stellenlink enthalten. Eine Kopfzeile URL oder Link ist erlaubt.",
  },
  CSV_LIMIT: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "JOBS_CSV_LIMIT",
    message: "Die CSV darf höchstens 10.000 Stellenlinks enthalten.",
  },
  INVALID_SEARCH_STATUS: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_SEARCH_STATUS",
    message: "Der Suchstatus muss true oder false sein.",
  },
  INVALID_TITLE: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_SEARCH_TITLE",
    message: "Bitte gib einen Titel mit 1 bis 200 Zeichen ein.",
  },
  INVALID_SEARCH_ID: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_SEARCH_ID",
    message: "Die Such-ID muss eine gültige positive Ganzzahl sein.",
  },
  INVALID_STATUS: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_STATUS",
    message: "Bitte wähle einen gültigen Stellenstatus: PENDING, BEWORBEN, PASSEND, NICHT_PASSEND oder AUSGELAUFEN.",
  },
  INVALID_SELECTION: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOB_SELECTION",
    message: "Bitte wähle mindestens eine Stelle und höchstens eine Seite aus.",
  },
  INVALID_ID: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_JOB_ID",
    message: "Die Stellen-ID muss eine gültige positive Ganzzahl sein.",
  },
  INVALID_SEARCH_URL: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_SEARCH_URL",
    message: "Bitte gib eine gültige HTTPS-Such-URL der unterstützten Jobbörse ein.",
  },
  INVALID_PAGE: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "INVALID_PAGE",
    message: "Die Seitenzahl muss eine positive ganze Zahl sein.",
  },
  SAVE_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_SEARCH_SAVE_FAILED",
    message: "Die Suchgruppe konnte nicht gespeichert werden. Bitte versuche es erneut.",
  },
  LOAD_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOBS_LOAD_FAILED",
    message: "Die Stellen konnten nicht geladen werden. Bitte versuche es erneut.",
  },
  COMBINATION_RESULTS_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_COMBINATION_RESULTS_FAILED",
    message: "Die letzten Abrufe der kombinierten Suche konnten nicht geladen werden.",
  },
  SEARCHES_LOAD_FAILED: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: "JOB_SEARCHES_LOAD_FAILED",
    message: "Die Suchgruppen konnten nicht geladen werden. Bitte versuche es erneut.",
  },
} as const satisfies Record<string, ApiErrorDefinition>;
