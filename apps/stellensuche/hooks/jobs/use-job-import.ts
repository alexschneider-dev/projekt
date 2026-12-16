"use client";

import { useEffect } from "react";
import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/fetch-json";
import { ROUTES } from "@/lib/constants/routes";
import { useAppMutation } from "@/lib/query/use-app-mutation";
import type {
  JobImportStateResult,
  RequestJobImportResult,
  StopJobImportResult,
} from "@/lib/types/jobs";


export function useJobImport() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["job-import"],
    queryFn: ({ signal }) => fetchJson<JobImportStateResult>(ROUTES.jobsImportApi, {
      method: "GET",
      signal,
    }),
    refetchInterval: query => query.state.data?.stopRequested ? 1000 : 5000,
  });
  const mutation = useAppMutation<RequestJobImportResult, void>({
    mutationFn: () => fetchJson(ROUTES.jobsImportApi, { method: "POST" }),
    invalidateKeys: [["job-import"]],
  });
  const stopMutation = useAppMutation<StopJobImportResult, void>({
    mutationFn: () => fetchJson(ROUTES.jobsImportApi, { method: "DELETE" }),
    invalidateKeys: [["job-import"]],
  });
  const finishedAt = query.data?.finishedAt;
  const progressAt = query.data?.running ? query.dataUpdatedAt : finishedAt;

  useEffect(() => {
    if (!progressAt) return;
    void client.invalidateQueries({ queryKey: ["job-combination-results"] });
  }, [
    client,
    progressAt,
  ]);

  useEffect(() => {
    if (!finishedAt) return;
    void client.invalidateQueries({ queryKey: ["jobs"] });
  }, [
    client,
    finishedAt,
  ]);

  return {
    query,
    mutation,
    stopMutation,
  };
}
