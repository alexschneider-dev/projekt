from http import HTTPStatus
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from versand.datenbank import metadaten, sitzung
from versand.main import app


PFAD = "/versand/api/v1/sendungen"


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    metadaten.create_all(engine)

    def testsitzung():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[sitzung] = testsitzung
    try:
        with TestClient(app) as verbindung:
            yield verbindung
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_eindeutige_bestellung(client):
    daten = {"bestellung_id": str(uuid4())}
    antwort = client.post(PFAD, json=daten)
    assert antwort.status_code == HTTPStatus.CREATED
    assert antwort.json()["status"] == "angelegt"
    assert client.post(PFAD, json=daten).status_code == HTTPStatus.CONFLICT
    assert client.get(PFAD).json() == [antwort.json()]


def test_zustellung(client):
    paket = client.post(PFAD, json={"bestellung_id": str(uuid4())}).json()
    url = f"{PFAD}/{paket['id']}"
    assert client.patch(url, json={"status": "zugestellt"}).status_code == HTTPStatus.CONFLICT
    assert client.patch(url, json={"status": "versendet"}).status_code == HTTPStatus.OK
    assert client.patch(url, json={"status": "storniert"}).status_code == HTTPStatus.CONFLICT
    assert client.patch(url, json={"status": "zugestellt"}).status_code == HTTPStatus.OK
    assert client.get(url).json()["status"] == "zugestellt"
    assert client.get(PFAD, params={"status": "versendet"}).json() == []


def test_storno_ist_endgueltig(client):
    paket = client.post(PFAD, json={"bestellung_id": str(uuid4())}).json()
    url = f"{PFAD}/{paket['id']}"
    assert client.patch(url, json={"status": "storniert"}).status_code == HTTPStatus.OK
    assert client.patch(url, json={"status": "versendet"}).status_code == HTTPStatus.CONFLICT


def test_ungueltige_eingaben(client):
    assert client.post(PFAD, json={"bestellung_id": "abc"}).status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert client.get(PFAD + "?limit=101").status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert client.get(f"{PFAD}/{uuid4()}").status_code == HTTPStatus.NOT_FOUND
    assert (
        client.post(
            PFAD,
            json={
                "bestellung_id": str(uuid4()),
                "status": "zugestellt",
            },
        ).status_code
        == HTTPStatus.UNPROCESSABLE_ENTITY
    )


def test_dokumentation(client):
    assert PFAD in client.get("/versand/openapi.json").json()["paths"]
    assert "/versand/static/swagger-ui-bundle.js" in client.get("/versand/docs").text
    assert client.get("/versand/static/swagger-ui-bundle.js").status_code == HTTPStatus.OK
