from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from versand.datenbank import metadaten, sendungen
from versand.schemas import NeueSendung
from versand.worker import verarbeiten


def test_nur_eine_sendung_pro_freigabe():
    engine = create_engine("sqlite://")
    metadaten.create_all(engine)
    eingabe = NeueSendung(bestellung_id=uuid4())
    wert = eingabe.model_dump_json().encode()

    with Session(engine) as db:
        verarbeiten(None, db)
        verarbeiten(b"{}", db)
        verarbeiten(wert, db)
        verarbeiten(wert, db)
        assert db.execute(select(sendungen.c.bestellung_id)).scalar_one() == eingabe.bestellung_id
