import assert from "node:assert/strict";
import test from "node:test";
import { checkListing } from "../scripts/jobs/availability.mjs";


const url = "https://www.stepstone.de/stellenangebote--Test--1-inline.html";
const failure = httpStatus => async () => {
  throw { httpStatus };
};

test("Nur eindeutige Ablaufmeldungen und HTTP 404 oder 410 gelten als ausgelaufen", async () => {
  assert.equal(await checkListing(url, failure(404)), "expired");
  assert.equal(await checkListing(url, failure(410)), "expired");
  const heading = "<h1>Dieses Stellenangebot ist leider nicht mehr verfügbar.</h1>";
  assert.equal(await checkListing(url, async () => heading), "expired");
  assert.equal(await checkListing(url, async () => '<script>{"@type":"JobPosting"}</script>'), "available");
  assert.equal(await checkListing(url, async () => "<script>" + heading + "</script>"), "unclear");
  assert.equal(await checkListing(url, async () => "<p>Stelle abgelaufen</p>"), "unclear");
  assert.equal(await checkListing(url, failure(302)), "unclear");
  assert.equal(await checkListing(url, failure(503)), "unclear");
  assert.equal(await checkListing(url, failure(undefined)), "unclear");
});

test("Zugriffssperren erreichen den Importdienst", async () => {
  await assert.rejects(checkListing(url, failure(429)), { httpStatus: 429 });
  await assert.rejects(checkListing(url, failure(403)), { httpStatus: 403 });
});

test("Nur normalisierte StepStone-Stellenlinks werden abgerufen", async () => {
  const calls = [];
  const load = async value => {
    calls.push(value);
    return "";
  };

  await checkListing("https://example.org/stellenangebote--Test.html", load);
  await checkListing("https://www.stepstone.de/jobs", load);
  await checkListing(url + "?tracking=1#test", load);
  assert.deepEqual(calls, [url]);
});
