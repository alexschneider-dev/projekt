import {
  expect,
  it,
} from "vitest";
import { parseGroupCsv } from "@/lib/jobs/group-csv";


it("liest Suchbegriffe als Text und unterscheidet Satzzeichen und Suchoperatoren", () => {
  const csv = [
    "\uFEFFSuchgruppe",
    "+Node.js +TypeScript",
    "  +node.js   +typescript ",
    "+Nodejs +TypeScript",
    '"""Founding Engineer"""',
    "",
  ].join("\r\n");
  const result = parseGroupCsv(csv);
  expect(result.duplicates).toBe(1);
  expect(result.terms.map(term => term.title)).toEqual([
    "+Node.js +TypeScript",
    "+Nodejs +TypeScript",
    '"Founding Engineer"',
  ]);
});

it("lehnt unvollständige oder ungeeignete Dateien vor dem Schreiben ab", () => {
  for (const csv of [
    "",
    "Suchgruppe\n",
    "Java\nhttps://www.stepstone.de/jobs/test",
    "Java\nPython;Backend",
    '"Java',
    "a".repeat(201),
    "Java\n".repeat(10_001),
    "Aktiv,Gemeinsame Einstellung,Parameter\nTRUE,Neueste zuerst,orderByField=date",
  ]) {
    expect(() => parseGroupCsv(csv)).toThrow();
  }
});
