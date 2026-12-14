import createClient from "openapi-fetch";
import type {
  operations,
  paths,
} from "./api";


export const client = createClient<paths>();
export type Bestellung = operations["BestellController_auflisten"]["responses"][200]["content"]["application/json"][number];
export const fehler = {
  laden: "Bestellungen konnten nicht geladen werden. Bitte die NestJS-API prüfen.",
  speichern: "Die Bestellung konnte nicht bestätigt werden. Bitte vor einem erneuten Versuch die Liste aktualisieren.",
  artikel: "Bitte einen Artikelnamen mit höchstens 120 Zeichen eingeben.",
};
