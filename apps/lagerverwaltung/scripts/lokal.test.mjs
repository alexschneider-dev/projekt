import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { setTimeout as warten } from "node:timers/promises";
import { parseEnv } from "node:util";


const basis = "https://localhost/lagerverwaltung";
const api = basis + "/api/v1";
const { LAGER_API_PASSWORT } = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
const headers = { Authorization: "Basic " + Buffer.from("lager:" + LAGER_API_PASSWORT).toString("base64") };

test("Swagger, OpenAPI und Zugriffsschutz", async () => {
  assert.ok((await fetch(basis + "/docs")).ok);
  assert.ok((await (await fetch(basis + "/openapi")).json()).paths["/api/v1/buchungen"].post);
  assert.equal((await fetch(api + "/bestand/TEST")).status, 401);
  assert.equal((await fetch(basis + "/actuator/metrics")).status, 401);
});

test("Zugang, parallele Entnahmen und Verarbeitung über Kafka", async () => {
  const artikel = crypto.randomUUID();
  const buchen = (richtung, menge) => fetch(api + "/buchungen", {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      artikel,
      richtung,
      menge,
    }),
  });
  assert.equal((await buchen("ZUGANG", 0)).status, 400);
  const zugang = await buchen("ZUGANG", 1);
  assert.equal(zugang.status, 201);
  const { id } = await zugang.json();

  const antworten = await Promise.all([
    buchen("ENTNAHME", 1),
    buchen("ENTNAHME", 1),
  ]);
  assert.deepEqual(antworten.map(antwort => antwort.status).sort(), [
    201,
    409,
  ]);
  assert.equal(await (await fetch(api + "/bestand/" + artikel, { headers })).json(), 0);

  const lesen = async () => (await fetch(api + "/buchungen/" + id, { headers })).json();
  for (let i = 0; i < 60; i++) {
    await warten(500);
    const stand = await lesen();
    if (!stand.verarbeitetAm) continue;

    assert.deepEqual(await lesen(), stand);
    assert.ok((await fetch(basis + "/actuator/metrics/lager.buchungen.verarbeitet", { headers })).ok);
    return;
  }

  assert.fail("Kafka hat die Buchung nicht innerhalb von 30 Sekunden bestätigt.");
});
