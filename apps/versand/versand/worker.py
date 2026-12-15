import logging
import os

from confluent_kafka import Consumer
from pydantic import ValidationError
from sqlalchemy.orm import Session

from .datenbank import datenbank, eintragen
from .fehler import FREIGABE_UNGUELTIG, KAFKA_FEHLER
from .schemas import NeueSendung


log = logging.getLogger(__name__)


def verarbeiten(wert: bytes | None, db: Session):
    try:
        freigabe = NeueSendung.model_validate_json(wert or b"")
    except ValidationError:
        log.warning(FREIGABE_UNGUELTIG)
        return

    eintragen(freigabe, db)
    db.commit()


def starten():
    consumer = Consumer({
        "bootstrap.servers": os.environ["KAFKA_BROKER"],
        "group.id": "versand-freigaben-v1",
        "auto.offset.reset": "earliest",
        "enable.auto.commit": False,
    })
    consumer.subscribe(["lager.freigegeben.v1"])
    try:
        while True:
            nachricht = consumer.poll(1)
            if nachricht is None:
                continue
            if nachricht.error():
                log.warning(KAFKA_FEHLER, extra={"fehler": nachricht.error()})
                continue

            # Bei einem Abbruch vor der Bestätigung schützt die eindeutige Bestell-ID.
            with Session(datenbank()) as db:
                verarbeiten(nachricht.value(), db)

            consumer.commit(message=nachricht, asynchronous=False)
    finally:
        consumer.close()


if __name__ == "__main__":
    starten()
