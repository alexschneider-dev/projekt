const assert = require("node:assert/strict");
const { test } = require("node:test");
const { bestellung } = require("../src/lib/schemas/bestellung");
const { Versand } = require("../src/versand");


test("Nur gültige Bestelldaten ohne interne Felder werden übernommen", () => {
  const daten = {
    artikel: " Tasse ",
    menge: 1,
  };
  assert.equal(bestellung.parse(daten).artikel, "Tasse");
  assert.equal(bestellung.safeParse({
    ...daten,
    verarbeitetAm: null,
  }).success, false);

  for (const menge of [
    0,
    1.5,
    1001,
    "2",
  ]) {
    assert.equal(bestellung.safeParse({
      ...daten,
      menge,
    }).success, false);
  }
});

test("Ohne Kafka-Bestätigung bleibt die Bestellung für den nächsten Versuch offen", async (t) => {
  const id = crypto.randomUUID();
  const daten = {
    id,
    artikel: "TASSE",
    menge: 2,
  };
  const updateMany = t.mock.fn();
  const versand = new Versand({
    bestellung: {
      findMany: async () => [daten],
      updateMany,
    },
  });
  const senden = t.mock.method(versand.producer, "send", async () => {});
  senden.mock.mockImplementationOnce(async () => { throw new Error(); });

  await assert.rejects(versand.senden());
  assert.equal(updateMany.mock.callCount(), 0);

  await versand.senden();
  assert.equal(senden.mock.callCount(), 2);
  assert.equal(senden.mock.calls[1].arguments[0].messages[0].key, id);
  assert.deepEqual(JSON.parse(senden.mock.calls[1].arguments[0].messages[0].value), daten);
  assert.equal(updateMany.mock.callCount(), 1);
});

test("Die Verarbeitung setzt nur einen noch leeren Zeitstempel", async (t) => {
  const id = crypto.randomUUID();
  const daten = {
    id,
    artikel: "TASSE",
    menge: 2,
  };
  const updateMany = t.mock.fn();
  const versand = new Versand({ bestellung: { updateMany } });

  await versand.verarbeiten(Buffer.from(JSON.stringify(daten)));
  assert.deepEqual(updateMany.mock.calls[0].arguments[0].where, {
    id,
    verarbeitetAm: null,
  });
});
