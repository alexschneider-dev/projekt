"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/fetch-json";
import { ROUTES } from "@/lib/constants/routes";
import { useAppMutation } from "@/lib/query/use-app-mutation";
import type {
  JobsQuery,
  UpdateJobStatusInput,
} from "@/lib/schemas/jobs/jobs.schema";
import type {
  JobLink,
  JobsPageResult,
} from "@/lib/types/jobs";
import { createQueryHref } from "@/lib/shared/search-params/query-state";
import { jobsQueryKey } from "@/lib/jobs/query-keys";


export function useJobsQuery(query: JobsQuery) {
  const queryKey = jobsQueryKey(query);

  return useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchJson<JobsPageResult>(
      createQueryHref(ROUTES.jobsApi, queryKey[1]),
      {
        method: "GET",
        signal,
      }
    ),
  });
}

export function useUpdateJobStatus() {
  return useAppMutation<JobLink, UpdateJobStatusInput>({
    mutationFn: (body) => fetchJson(ROUTES.jobsApi, {
      method: "PATCH",
      body,
    }),
    invalidateKeys: [["jobs"]],
  });
}
