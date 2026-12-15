import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Text } from "@/components/ui/text";
import { useJobAvailability } from "@/hooks/jobs/use-job-availability";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";


export function JobAvailabilityControl({ pending }: { pending: number | undefined }) {
  const {
    query,
    action,
    state,
  } = useJobAvailability();
  const active = state?.active;
  const limited = Boolean(state?.waitMs);
  const label = active ? "Prüfung läuft" : state?.stopped || state?.blocked ? "Prüfung beendet" : "Letzte Prüfung";

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        disabled={query.isPending || action.isPending || (!active && (limited || !pending || query.isError))}
        onClick={() => action.mutate(active ? "DELETE" : "POST")}
      >
        {active ? "Prüfung stoppen" : "Alle Pending-Stellen prüfen"}
      </Button>
      <Text variant="meta">
        {limited
          ? "Die nächste Prüfung ist morgen ab 00:00 Uhr (Berliner Zeit) möglich."
          : "Du kannst die Prüfung einmal pro Kalendertag (Berliner Zeit) starten."}
        {" "}Die Prüfung läuft im Hintergrund, auch wenn du die Seite schließt.
        Nur eindeutig abgelaufene Stellen erhalten den Status „Ausgelaufen“.
      </Text>
      {state && (
        <Text
          variant="meta"
          role="status"
        >
          {label} · {state.processed} von {state.total} bearbeitet · {state.expired} als ausgelaufen markiert
          {" · "}{state.unclear} unklar
        </Text>
      )}
      {state?.blocked && <FieldError>{ERROR_JOBS.AVAILABILITY_BLOCKED.message}</FieldError>}
      {query.isError && (
        <div className="space-y-2">
          <FieldError>{ERROR_JOBS.AVAILABILITY_STATUS.message}</FieldError>
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Erneut versuchen
          </Button>
        </div>
      )}
    </div>
  );
}
