import { HttpStatus as HTTP_STATUS } from "@nestjs/common";


export const fehler = {
  eingabe: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "EINGABE_UNGUELTIG",
    message: "Bitte einen Artikel und eine ganzzahlige Menge von 1 bis 1000 angeben.",
  },
  id: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: "ID_UNGUELTIG",
    message: "Die Bestellnummer muss eine UUID sein.",
  },
  fehlt: {
    status: HTTP_STATUS.NOT_FOUND,
    code: "BESTELLUNG_FEHLT",
    message: "Die Bestellung wurde nicht gefunden.",
  },
  cache: "Der Zwischenspeicher ist nicht verfügbar.",
  versand: "Der Versand wird beim nächsten Durchlauf wiederholt.",
  ereignis: "Ungültiges Bestellereignis übersprungen.",
  start: "Der Dienst konnte nicht gestartet werden.",
};
