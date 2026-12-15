from enum import Enum
from http import HTTPStatus

from fastapi import HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class Meldung(BaseModel):
    detail: str


class Fehler(Enum):
    EINGABE = HTTPStatus.UNPROCESSABLE_ENTITY, "Bitte die Eingaben und das Format der IDs prüfen."
    UNBEKANNT = HTTPStatus.NOT_FOUND, "Die Sendung wurde nicht gefunden."
    DOPPELT = HTTPStatus.CONFLICT, "Für diese Bestellung gibt es bereits eine Sendung."
    WECHSEL = HTTPStatus.CONFLICT, "Der gewünschte Statuswechsel ist nicht möglich."
    DATENBANK = HTTPStatus.SERVICE_UNAVAILABLE, "Die Versanddaten sind vorübergehend nicht verfügbar."

    def ausnahme(self):
        return HTTPException(status_code=self.value[0], detail=self.value[1])

    def antwort(self):
        return JSONResponse(status_code=self.value[0], content={"detail": self.value[1]})


def beschreibungen(*fehler: Fehler):
    return {
        eintrag.value[0]: {
            "description": eintrag.value[1],
            "model": Meldung,
        }
        for eintrag in fehler
    }


FREIGABE_UNGUELTIG = "Ungültige Versandfreigabe übersprungen."
KAFKA_FEHLER = "Kafka meldet einen Fehler bei der Versandfreigabe."
