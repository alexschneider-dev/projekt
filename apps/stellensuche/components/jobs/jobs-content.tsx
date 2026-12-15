"use client";

import { useEffect } from "react";
import SectionWrapper from "@/components/ui/page/section-wrapper";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { JobsTable } from "./jobs-table";
import { JobsOrder } from "./jobs-order";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useGroups } from "@/hooks/jobs/use-job-groups";
import { JobsFilter } from "./jobs-filter";
import { JobCsvUpload } from "./job-csv-upload";
import { JobAvailabilityControl } from "./job-availability-control";
import { useJobsQuery } from "@/hooks/jobs/use-jobs-query";
import { useJobsSearchParams } from "@/hooks/jobs/use-jobs-search-params";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";


export function JobsContent() {
  const {
    filters,
    setScope,
    setDays,
    setSort,
    setPage,
    valid,
    setStatus,
  } = useJobsSearchParams();
  const { page } = filters;
  const query = useJobsQuery(filters);
  const groups = useGroups();
  const scopes = groups.data?.groups.filter(group => group.isScope) ?? [];

  useEffect(() => {
    if (!valid || (query.data && query.data.page !== page)) {
      setPage(query.data?.page ?? 1, true);
    }
  }, [
    valid,
    query.data,
    page,
    setPage,
  ]);

  return (
    <SectionWrapper>
      <h1>Stellen</h1>
      {query.data && (
        <Text
          variant="meta"
          role="status"
        >
          Pending: {query.data.pendingTotal.toLocaleString("de-DE")}
        </Text>
      )}
      <Text variant="intro">
        Pro Seite werden bis zu 100 Stellen angezeigt. Stellen ohne Veröffentlichungsdatum
        erscheinen bei Datumssortierung zuletzt und bei einem Zeitfilter nicht in der Liste.
      </Text>
      <div className="space-y-8">
        <JobAvailabilityControl pending={query.data?.pendingTotal} />
        <JobCsvUpload />
        <div className="flex flex-wrap items-end gap-4">
          <JobsFilter
            status={filters.status}
            onChange={setStatus}
          />
          {(scopes.length > 0 || filters.scope) && (
            <div className="w-full space-y-2 sm:max-w-xs">
              <Label htmlFor="job-scope">Suchbereich</Label>
              <Select
                id="job-scope"
                value={filters.scope ?? ""}
                onChange={event => setScope(event.target.value || undefined)}
              >
                <option value="">Alle Suchbereiche</option>
                {scopes.map(scope => (
                  <option
                    key={scope.id}
                    value={scope.id}
                  >
                    {scope.title}{scope.active ? "" : " (inaktiv)"}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <JobsOrder
            filters={filters}
            setDays={setDays}
            setSort={setSort}
          />
        </div>
        {query.isPending ? (
          <Text role="status">Stellen werden geladen …</Text>
        ) : query.isError ? (
          <div className="space-y-3">
            <FieldError>{ERROR_JOBS.LOAD_FAILED.message}</FieldError>
            <Button
              variant="outline"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              Erneut versuchen
            </Button>
          </div>
        ) : (
          <JobsTable
            result={query.data}
            onPageChange={setPage}
          />
        )}
      </div>
    </SectionWrapper>
  );
}
