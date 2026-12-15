import { createApiError } from "@/lib/http/errors";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";
import { jobGroupSchema } from "@/lib/schemas/jobs/jobs.schema";


export type Term = {
  title: string;
  active: boolean;
};

export function termKey(title: string) {
  return title.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
}

function invalid(): never {
  throw createApiError(ERROR_JOBS.GROUP_CSV_CONTENT);
}

// Eine Zeile pro Gruppe. Verdoppelte Anführungszeichen in CSV-Feldern bleiben erhalten.
function fields(line: string, separator: string) {
  const values: string[] = [];
  let start = 0;
  let quoted = false;
  for (let i = 0; i <= line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    if (i !== line.length && (quoted || line[i] !== separator)) continue;

    const raw = line.slice(start, i).trim();
    if (raw.startsWith('"')) {
      if (!/^"(?:[^"]|"")*"$/.test(raw)) invalid();
      values.push(raw.slice(1, -1).replaceAll('""', '"').trim());
    } else {
      if (raw.includes('"')) invalid();
      values.push(raw);
    }
    start = i + 1;
  }
  return values;
}

export function parseGroupCsv(content: string) {
  const lines = content.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/).filter(line => line.trim());
  const first = lines[0]?.trim() ?? "";
  const sheet = /^"?Aktiv"?[,;]"?Gemeinsame Einstellung"?[,;]/i.test(first);
  const separator = /^"?Aktiv"?;/.test(first) ? ";" : ",";
  if (sheet) {
    const header = lines.findIndex(line => fields(line, separator)[1] === "Kleine Gruppen · Suchbegriffe");
    if (header < 0) invalid();
    lines.splice(0, header + 1);
  } else if (/^"?(Suchgruppe|Suchbegriff|Suchbegriffe|Suchgruppen|Titel)"?$/i.test(first)) {
    lines.shift();
  }
  if (lines.length > 10_000) throw createApiError(ERROR_JOBS.GROUP_CSV_LIMIT);

  const terms = new Map<string, Term>();
  for (const line of lines) {
    const row = fields(line, separator);
    if (sheet ? row.length !== 3 : row.length !== 1) invalid();
    if (!sheet && !line.trim().startsWith('"') && line.includes(";")) invalid();

    const state = sheet ? row[0] : "TRUE";
    if (!state || !/^(TRUE|FALSE|WAHR|FALSCH)$/i.test(state)) invalid();

    const parsed = jobGroupSchema.shape.title.safeParse(row[sheet ? 1 : 0]);
    if (!parsed.success || /[\uFFFD\p{Cc}]|^https?:\/\//iu.test(parsed.data)) invalid();

    const key = termKey(parsed.data);
    if (!terms.has(key)) {
      terms.set(key, {
        title: parsed.data,
        active: /^(TRUE|WAHR)$/i.test(state),
      });
    }
  }
  if (!terms.size) invalid();
  return {
    terms: [...terms.values()],
    duplicates: lines.length - terms.size,
  };
}
