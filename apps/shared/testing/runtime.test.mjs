import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";


const require = createRequire(import.meta.url);
const entries = [
  "http/api-error",
  "http/checks",
  "http/create-api-error",
  "http/fetch-json",
  "http/responses",
  "http/status",
  "http/errors/types",
  "query/use-app-mutation",
];

for (const entry of entries) {
  test(`Paketexport ${entry} lädt in Node als JavaScript über import und require`, async () => {
    const specifier = `@projekt/shared/${entry}`;
    assert.match(import.meta.resolve(specifier), /\/dist\/.+\.js$/);

    const imported = await import(specifier);
    const required = require(specifier);
    for (const key of Object.keys(imported)) {
      assert.equal(required[key], imported[key]);
    }
  });
}
