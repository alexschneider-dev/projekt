import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from http import HTTPStatus
from uuid import uuid4


URL = "https://localhost/versand/api/v1/sendungen"


def anfrage(methode, url, daten=None):
    befehl = [
        "curl",
        "-sS",
        "--max-time",
        "10",
        "-X",
        methode,
        "-w",
        "\\n%{http_code}",
        url,
    ]
    if daten:
        befehl.extend(
            [
                "-H",
                "Content-Type: application/json",
                "--data",
                json.dumps(daten),
            ]
        )

    ergebnis = subprocess.check_output(befehl, text=True)
    inhalt, code = ergebnis.rsplit("\n", 1)
    return int(code), json.loads(inhalt)


def pruefen():
    daten = {"bestellung_id": str(uuid4())}
    code, paket = anfrage("POST", URL, daten)
    assert code == HTTPStatus.CREATED, paket
    assert anfrage("POST", URL, daten)[0] == HTTPStatus.CONFLICT

    url = f"{URL}/{paket['id']}"
    with ThreadPoolExecutor(max_workers=2) as pool:
        versand = pool.submit(anfrage, "PATCH", url, {"status": "versendet"})
        storno = pool.submit(anfrage, "PATCH", url, {"status": "storniert"})
        assert {versand.result()[0], storno.result()[0]} == {
            HTTPStatus.OK,
            HTTPStatus.CONFLICT,
        }

    code, stand = anfrage("GET", url)
    assert code == HTTPStatus.OK
    if stand["status"] == "versendet":
        assert anfrage("PATCH", url, {"status": "zugestellt"})[0] == HTTPStatus.OK
    else:
        assert stand["status"] == "storniert"

    print("Sendung angelegt, doppelte Bestell-ID und parallelen Statuswechsel geprüft.")


if __name__ == "__main__":
    pruefen()
