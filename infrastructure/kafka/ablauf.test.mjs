import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { setTimeout as warten } from "node:timers/promises";
import { parseEnv } from "node:util";


const datei = new URL("../../apps/lagerverwaltung/.env.local", import.meta.url);
const { LAGER_API_PASSWORT } = parseEnv(readFileSync(datei, "utf8"));
const lager = "https://localhost/lagerverwaltung/api/v1";
const zugang = { Authorization: "Basic " + Buffer.from("lager:" + LAGER_API_PASSWORT).toString("base64") };

async function erstellen(url, daten, headers = {}) {
  const antwort = await fetch(url, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(daten),
  });
  assert.equal(antwort.status, 201);

  return antwort.json();
}

test("Nur die vollständig lieferbare Bestellung erzeugt eine Sendung", async () => {
  const artikel = crypto.randomUUID();
  await erstellen(lager + "/buchungen", {
    artikel,
    menge: 2,
    richtung: "ZUGANG",
  }, zugang);

  const bestellen = (menge) => erstellen("https://localhost/bestellungen/api/v1/orders", {
    artikel,
    menge,
  });
  const fehlbestand = await bestellen(3);
  const lieferbar = await bestellen(2);

  for (let versuch = 0; versuch < 60; versuch++) {
    await warten(500);
    const antwort = await fetch("https://localhost/versand/api/v1/sendungen?limit=100");
    assert.ok(antwort.ok);

    const sendungen = await antwort.json();
    assert.ok(!sendungen.some(s => s.bestellung_id === fehlbestand.id));
    const treffer = sendungen.filter(s => s.bestellung_id === lieferbar.id);
    if (!treffer.length) continue;

    assert.equal(treffer.length, 1);
    assert.equal(treffer[0].status, "angelegt");
    const bestand = await fetch(lager + "/bestand/" + artikel, { headers: zugang });
    assert.equal(await bestand.json(), 0);
    return;
  }

  assert.fail("Nach 30 Sekunden fehlt die Sendung.");
});
