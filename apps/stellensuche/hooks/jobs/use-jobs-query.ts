"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/fetch-json";
import { ROUTES } from "@/lib/constants/routes";
import type { markJobsApplied } from "@/lib/jobs/mark-applied";
import type { deleteAllJobs } from "@/lib/jobs/delete-all";
import { useAppMutation } from "@/lib/query/use-app-mutation";
import type {
  ApplyPageInput,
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

export function useApplyPage() {
  return useAppMutation<Awaited<ReturnType<typeof markJobsApplied>>, ApplyPageInput>({
    mutationFn: body => fetchJson(ROUTES.jobsApi, {
      method: "POST",
      body,
    }),
    invalidateKeys: [["jobs"]],
  });
}

export function useDeleteAllJobs() {
  return useAppMutation<Awaited<ReturnType<typeof deleteAllJobs>>, void>({
    mutationFn: () => fetchJson(ROUTES.jobsApi, {
      method: "DELETE",
      body: { confirmDeleteAll: true },
    }),
    invalidateKeys: [["jobs"]],
  });
}
