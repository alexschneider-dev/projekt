"use client";

import { useEffect } from "react";
import SectionWrapper from "@/components/ui/page/section-wrapper";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { JobsTable } from "./jobs-table";
import { JobsFilter } from "./jobs-filter";
import { DeleteAllJobs } from "./delete-all-jobs";
import { JobCsvUpload } from "./job-csv-upload";
import { JobAvailabilityControl } from "./job-availability-control";
import { useJobsQuery } from "@/hooks/jobs/use-jobs-query";
import { useJobsSearchParams } from "@/hooks/jobs/use-jobs-search-params";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";


export function JobsContent() {
  const {
    filters,
    setScope,
    setTerm,
    setSection,
    setDays,
    setSort,
    setPage,
    valid,
    setStatus,
  } = useJobsSearchParams();
  const { page } = filters;
  const query = useJobsQuery(filters);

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
        <div className="flex flex-wrap items-start gap-4">
          <JobCsvUpload />
          <DeleteAllJobs />
        </div>
        <JobsFilter
          filters={filters}
          setStatus={setStatus}
          setScope={setScope}
          setTerm={setTerm}
          sections={query.data?.sections ?? []}
          setSection={setSection}
          setDays={setDays}
          setSort={setSort}
        />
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
