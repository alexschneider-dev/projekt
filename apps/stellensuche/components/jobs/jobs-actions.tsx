import { AppLink } from "@/components/ui/app-link";
import { Disclosure } from "@/components/ui/disclosure";
import { createPageCsv } from "@/lib/jobs/page-csv";
import type { JobsPageResult } from "@/lib/types/jobs";
import { ApplyPage } from "./apply-page";
import { DeleteAllJobs } from "./delete-all-jobs";
import { JobCsvUpload } from "./job-csv-upload";
import { JobAvailabilityControl } from "./job-availability-control";


export function JobsActions({ result }: { result: JobsPageResult | undefined }) {
  return (
    <Disclosure title="Aktionen">
      <div className="space-y-5 pt-2">
        <JobAvailabilityControl pending={result?.pendingTotal} />
        <div className="flex flex-wrap items-start gap-4">
          <JobCsvUpload />
          <ApplyPage result={result} />
          {result && result.items.length > 0 && (
            <AppLink
              variant="outline"
              navigationMode="document"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(createPageCsv(result.items))}`}
              download={`stellenlinks-seite-${result.page}.csv`}
            >
              Stellenlinks dieser Seite als CSV herunterladen
            </AppLink>
          )}
        </div>
        <div className="border-t pt-5">
          <DeleteAllJobs />
        </div>
      </div>
    </Disclosure>
  );
}
