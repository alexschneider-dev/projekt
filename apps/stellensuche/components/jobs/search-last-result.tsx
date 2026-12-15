import { Text } from "@/components/ui/text";
import type { CombinationResults } from "@/lib/types/jobs";


type SearchProgress = CombinationResults["items"][number];

export function SearchLastResult({ search }: { search: SearchProgress }) {
  const result = `${search.lastScannedCount} von ${search.lastResultCount ?? "unbekannt"} Treffern erfasst`;

  return (
    <div className="space-y-1">
      <Text>{result}</Text>
      <Text variant="meta">
        {search.lastScannedPages} von {search.lastTotalPages ?? "unbekannt"} Seiten erfasst
      </Text>
      <Text variant="meta">
        {search.lastScanComplete ? "Vollständig" : "Unvollständig"}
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
