const assert = require("node:assert/strict");
const { setTimeout: warten } = require("node:timers/promises");
const { test } = require("node:test");
const { HttpStatus: HTTP_STATUS } = require("@nestjs/common");


const basis = "https://localhost/bestellungen";
const pfad = "/api/v1/orders";

function bestellen(menge) {
  return fetch(basis + pfad, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      artikel: "Testartikel",
      menge,
    }),
  });
}

test("Swagger und OpenAPI sind über den gemeinsamen Proxy erreichbar", async () => {
  const dokument = await (await fetch(basis + "/openapi.json")).json();
  assert.ok(dokument.paths["/bestellungen" + pfad].post);
  assert.ok((await fetch(basis + "/docs/swagger-ui-init.js")).ok);
});

test("Die API lehnt ungültige Mengen und Bestellnummern ab", async () => {
  assert.equal((await bestellen(0)).status, HTTP_STATUS.BAD_REQUEST);
  assert.equal((await fetch(basis + pfad + "/abc")).status, HTTP_STATUS.BAD_REQUEST);
  assert.equal((await fetch(basis + pfad + "/" + crypto.randomUUID())).status, HTTP_STATUS.NOT_FOUND);
});

test("Der Worker verarbeitet die Bestellung über Kafka", async () => {
  const antwort = await bestellen(2);
  assert.equal(antwort.status, HTTP_STATUS.CREATED);

  const neu = await antwort.json();
  assert.equal(neu.verarbeitetAm, null);
  const url = basis + pfad + "/" + neu.id;
  for (let versuch = 0; versuch < 60; versuch++) {
    await warten(500);
    const stand = await (await fetch(url)).json();
    if (!stand.verarbeitetAm) continue;

    assert.equal(stand.id, neu.id);
    assert.deepEqual(await (await fetch(url)).json(), stand);
    return;
  }

  assert.fail("Nach 30 Sekunden fehlt der Verarbeitungszeitpunkt.");
});
