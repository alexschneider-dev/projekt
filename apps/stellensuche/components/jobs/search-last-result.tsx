import { Text } from "@/components/ui/text";
import type { CombinationResults } from "@/lib/types/jobs";


type SearchProgress = CombinationResults["items"][number];

export function SearchLastResult({ search }: { search: SearchProgress }) {
  const result = `${search.lastScannedCount} von ${search.lastResultCount ?? "unbekannt"} Treffern erfasst`;

  const { lastResultCount, lastMainCount, lastRegionalCount, lastSemanticCount } = search;
  const breakdown = lastResultCount != null && lastMainCount != null
    && lastRegionalCount != null && lastSemanticCount != null
    ? [
      `Main ${lastMainCount}`,
      `Regional ${lastRegionalCount}`,
      `Semantic ${lastSemanticCount}`,
      `Unbekannt ${lastResultCount - lastMainCount - lastRegionalCount - lastSemanticCount}`,
    ].join(" · ")
    : "Aufteilung nach Trefferart nicht verfügbar";

  return (
    <div className="space-y-1">
      <Text>{result}</Text>
      <Text variant="meta">{breakdown}</Text>
      <Text variant="meta">
        {search.lastScannedPages} von {search.lastTotalPages ?? "unbekannt"} Seiten erfasst
      </Text>
      <Text variant="meta">
        {search.lastScanComplete && search.lastTotalPages !== null && search.lastScannedPages < search.lastTotalPages
          ? "Vollständig für die Auswahl · semantische Treffer ausgeschlossen"
          : search.lastScanComplete ? "Vollständig" : "Unvollständig"}
      </Text>
      <Text variant="meta">
        <time dateTime={search.lastFetchedAt}>
          {new Intl.DateTimeFormat("de-DE", {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: "Europe/Berlin",
          }).format(new Date(search.lastFetchedAt))}
        </time>
      </Text>
    </div>
  );
}
