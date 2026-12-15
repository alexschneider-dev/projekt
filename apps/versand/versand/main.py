from http import HTTPStatus
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Query
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .datenbank import sendungen, sitzung
from .fehler import Fehler, beschreibungen
from .schemas import NeueSendung, Sendung, Status, Statuswechsel


app = FastAPI(
    title="Lokale Versandverwaltung",
    description="Eine Sendung pro Bestell-ID. Bestell-IDs dienen als externe Referenzen.",
    docs_url=None,
    redoc_url=None,
    openapi_url="/versand/openapi.json",
)
app.mount("/versand/static", StaticFiles(directory="node_modules/swagger-ui-dist"), name="swagger")
api = APIRouter(
    prefix="/versand/api/v1/sendungen",
    tags=["Sendungen"],
    responses=beschreibungen(Fehler.EINGABE, Fehler.DATENBANK),
)
Datenbank = Annotated[Session, Depends(sitzung)]
vorher = {
    Status.VERSENDET: Status.ANGELEGT,
    Status.STORNIERT: Status.ANGELEGT,
    Status.ZUGESTELLT: Status.VERSENDET,
}


@app.exception_handler(RequestValidationError)
async def eingabefehler(request, exc):
    return Fehler.EINGABE.antwort()


@app.exception_handler(SQLAlchemyError)
async def datenbankfehler(request, exc):
    return Fehler.DATENBANK.antwort()


@app.get("/versand/docs", include_in_schema=False)
def dokumentation():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url,
        title=app.title,
        swagger_js_url="/versand/static/swagger-ui-bundle.js",
        swagger_css_url="/versand/static/swagger-ui.css",
        swagger_favicon_url="/versand/static/favicon-32x32.png",
        swagger_ui_parameters={"validatorUrl": None},
    )


@app.get("/versand/health", summary="Erreichbarkeit der Versanddaten prüfen")
def zustand(db: Datenbank):
    db.execute(select(sendungen.c.id).limit(1))
    return {"status": "bereit"}


@api.post(
    "",
    status_code=HTTPStatus.CREATED,
    summary="Sendung anlegen",
    responses=beschreibungen(Fehler.DOPPELT),
)
def anlegen(eingabe: NeueSendung, db: Datenbank) -> Sendung:
    anweisung = (
        insert(sendungen)
        .values(bestellung_id=eingabe.bestellung_id, status=Status.ANGELEGT)
        .on_conflict_do_nothing(index_elements=[sendungen.c.bestellung_id])
        .returning(sendungen)
    )
    eintrag = db.execute(anweisung).mappings().one_or_none()
    if eintrag is None:
        raise Fehler.DOPPELT.ausnahme()

    db.commit()
    return Sendung.model_validate(eintrag)


@api.get("", summary="Sendungen nach Status auflisten")
def auflisten(
    db: Datenbank,
    status: Status | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Sendung]:
    abfrage = select(sendungen).order_by(sendungen.c.erstellt_am.desc(), sendungen.c.id)
    if status:
        abfrage = abfrage.where(sendungen.c.status == status)

    return [Sendung.model_validate(row) for row in db.execute(abfrage.limit(limit).offset(offset)).mappings()]


@api.get("/{sendung_id}", summary="Sendung abrufen", responses=beschreibungen(Fehler.UNBEKANNT))
def lesen(sendung_id: UUID, db: Datenbank) -> Sendung:
    eintrag = db.execute(select(sendungen).where(sendungen.c.id == sendung_id)).mappings().one_or_none()
    if eintrag is None:
        raise Fehler.UNBEKANNT.ausnahme()

    return Sendung.model_validate(eintrag)


@api.patch(
    "/{sendung_id}",
    summary="Sendung versenden, zustellen oder vor dem Versand stornieren",
    responses=beschreibungen(Fehler.UNBEKANNT, Fehler.WECHSEL),
)
def wechseln(sendung_id: UUID, eingabe: Statuswechsel, db: Datenbank) -> Sendung:
    # Die Bedingung verhindert, dass parallele Anfragen denselben Ausgangsstatus überschreiben.
    anweisung = (
        update(sendungen)
        .where(sendungen.c.id == sendung_id, sendungen.c.status == vorher.get(eingabe.status))
        .values(status=eingabe.status, geaendert_am=func.now())
        .returning(sendungen)
    )
    eintrag = db.execute(anweisung).mappings().one_or_none()
    if eintrag is None:
        lesen(sendung_id, db)
        raise Fehler.WECHSEL.ausnahme()

    db.commit()
    return Sendung.model_validate(eintrag)


app.include_router(api)
