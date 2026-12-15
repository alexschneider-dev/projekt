from datetime import datetime
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel


class Status(StrEnum):
    ANGELEGT = "angelegt"
    VERSENDET = "versendet"
    ZUGESTELLT = "zugestellt"
    STORNIERT = "storniert"


class NeueSendung(BaseModel, extra="forbid"):
    bestellung_id: UUID


class Statuswechsel(BaseModel, extra="forbid"):
    status: Status


class Sendung(BaseModel):
    id: UUID
    bestellung_id: UUID
    status: Status
    erstellt_am: datetime
    geaendert_am: datetime
