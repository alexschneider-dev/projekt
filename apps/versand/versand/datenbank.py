import os
from collections.abc import Iterator
from functools import cache
from uuid import uuid4

from sqlalchemy import URL, Column, DateTime, Engine, MetaData, String, Table, Uuid, create_engine, func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .schemas import NeueSendung, Status


metadaten = MetaData()
sendungen = Table(
    "sendungen",
    metadaten,
    Column("id", Uuid, primary_key=True, default=uuid4),
    Column("bestellung_id", Uuid, nullable=False, unique=True),
    Column("status", String(20), nullable=False),
    Column("erstellt_am", DateTime(timezone=True), nullable=False, server_default=func.now()),
    Column("geaendert_am", DateTime(timezone=True), nullable=False, server_default=func.now()),
)


@cache
def datenbank() -> Engine:
    url = URL.create(
        "postgresql+psycopg",
        username="versand_app",
        password=os.environ["VERSAND_PASSWORT"],
        host="postgres-projekt",
        database="postgres",
        query={"options": "-csearch_path=versand"},
    )

    return create_engine(url, pool_pre_ping=True, pool_size=4, max_overflow=2)


def sitzung() -> Iterator[Session]:
    with Session(datenbank()) as db:
        yield db


def eintragen(eingabe: NeueSendung, db: Session):
    anweisung = (
        insert(sendungen)
        .values(bestellung_id=eingabe.bestellung_id, status=Status.ANGELEGT)
        .on_conflict_do_nothing(index_elements=[sendungen.c.bestellung_id])
        .returning(sendungen)
    )
    return db.execute(anweisung).mappings().one_or_none()
