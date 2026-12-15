"use client";

import { FieldError } from "@/components/ui/field";
import { LabeledSelect } from "@/components/ui/labeled-select";
import { useGroups } from "@/hooks/jobs/use-job-groups";
import type { useJobsSearchParams } from "@/hooks/jobs/use-jobs-search-params";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";
import {
  JOB_STATUSES,
  JOB_STATUS_LABELS,
} from "@/lib/jobs/status";
import {
  jobPeriodSchema,
  jobsQuerySchema,
  jobStatusSchema,
} from "@/lib/schemas/jobs/jobs.schema";


type JobsFilterProps = Pick<
  ReturnType<typeof useJobsSearchParams>,
  "filters" | "setStatus" | "setScope" | "setDays" | "setSort"
>;

export function JobsFilter({
  filters,
  setStatus,
  setScope,
  setDays,
  setSort,
}: JobsFilterProps) {
  const groups = useGroups();
  const scopes = groups.data?.groups.filter(group => group.isScope) ?? [];
  const unknownScope = filters.scope && !scopes.some(scope => String(scope.id) === filters.scope);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <LabeledSelect
        label="Status"
        value={filters.status ?? "all"}
        onChange={({ target }) => setStatus(target.value === "all" ? undefined : jobStatusSchema.parse(target.value))}
      >
        <option value="all">Alle Stellen</option>
        {JOB_STATUSES.map(value => (
          <option
            key={value}
            value={value}
          >
            {JOB_STATUS_LABELS[value]}
          </option>
        ))}
      </LabeledSelect>
      <LabeledSelect
        label="Große Gruppe"
        value={filters.scope ?? ""}
        disabled={!scopes.length && !filters.scope}
        onChange={({ target }) => setScope(target.value || undefined)}
      >
        <option value="">Alle großen Gruppen</option>
        {unknownScope && <option value={filters.scope}>Ausgewählte Gruppe</option>}
        {scopes.map(scope => (
          <option
            key={scope.id}
            value={scope.id}
          >
            {scope.title}{scope.active ? "" : " (inaktiv)"}
          </option>
        ))}
      </LabeledSelect>
      <LabeledSelect
        label="Veröffentlicht"
        value={filters.days ?? ""}
        onChange={({ target }) => setDays(target.value ? jobPeriodSchema.parse(target.value) : undefined)}
      >
        <option value="">Alle Zeiträume</option>
        {jobPeriodSchema.options.map(days => (
          <option
            key={days}
            value={days}
          >
            {days === "1" ? "Letzte 24 Stunden" : `Letzte ${days} Tage`}
          </option>
        ))}
      </LabeledSelect>
      <LabeledSelect
        label="Sortierung"
        wrapperClassName="lg:col-span-2"
        value={filters.sort ?? ""}
        onChange={({ target }) => setSort(jobsQuerySchema.shape.sort.parse(target.value || undefined))}
      >
        <option value="">Neueste Funde zuerst</option>
        <option value="newest">Neueste Veröffentlichungen zuerst</option>
        <option value="oldest">Älteste Veröffentlichungen zuerst</option>
      </LabeledSelect>
      {groups.isError && <FieldError>{ERROR_JOBS.SEARCHES_LOAD_FAILED.message}</FieldError>}
    </div>
  );
}
