import type { JobsQuery } from "@/lib/schemas/jobs/jobs.schema";
import { createJobsQueryString } from "@/lib/shared/search-params/query-state";


export const availabilityQueryKey = ["job-availability"];

export function jobsQueryKey(query: JobsQuery) {
  return [
    "jobs",
    createJobsQueryString("", query.page, query.status, query),
  ] as const;
}
