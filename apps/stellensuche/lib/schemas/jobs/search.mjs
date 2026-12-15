import { z } from "zod";


// Die aufrufenden Werkzeuge übersetzen Schemafehler in ihre zentralen Meldungen.
export const jobSearchUrlSchema = z.string().trim().url().refine((value) => {
  if (!URL.canParse(value)) return false;

  const url = new URL(value);
  return url.origin === "https://www.stepstone.de"
    && url.pathname.startsWith("/jobs/")
    && !url.username
    && !url.password;
}).transform((value) => {
  const url = new URL(value);
  url.searchParams.delete("page");
  url.hash = "";
  return url.href;
});

// Der Vorlagenlink liefert Ort und Filter. Der Suchtext ersetzt den Beispielbegriff
// sowohl im Pfad als auch im Parameter q.
export function combineSearchUrl(template, term, newestFirst = true) {
  const url = new URL(jobSearchUrlSchema.parse(template));
  const parts = url.pathname.slice("/jobs/".length).split("/").filter(Boolean);
  const remote = parts[0] === "home-office" ? parts.shift() : undefined;
  const place = parts.at(-1)?.startsWith("in-") ? parts.pop() : undefined;
  const slug = term.trim().toLowerCase().replaceAll(".", "").replaceAll('"', "")
    .split(/\s+/).map(encodeURIComponent).join("-");
  url.pathname = ["/jobs", remote, slug, place].filter(Boolean).join("/");
  if (newestFirst) url.searchParams.set("orderByField", "date");
  else url.searchParams.delete("orderByField");
  url.searchParams.set("q", term.trim());
  return jobSearchUrlSchema.parse(url.href);
}
