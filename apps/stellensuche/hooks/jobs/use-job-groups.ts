"use client";

import { useQuery } from "@tanstack/react-query";
import type { JobGroup } from "@prisma/client";
import { ROUTES } from "@/lib/constants/routes";
import { fetchJson } from "@/lib/http/fetch-json";
import { useAppMutation } from "@/lib/query/use-app-mutation";
import type {
  GroupInput,
  GroupToggle,
} from "@/lib/schemas/jobs/jobs.schema";


type Groups = {
  groups: JobGroup[];
  newestFirst: boolean;
  includeSemantic: boolean;
  canImportCsv: boolean;
};

const queryKey = ["job-groups"];

export function useGroups() {
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchJson<Groups>(ROUTES.jobGroupsApi, {
      method: "GET",
      signal,
    }),
  });
}

export function useGroupSettings() {
  return useAppMutation<unknown, GroupToggle>({
    mutationFn: body => fetchJson(ROUTES.jobGroupsApi, {
      method: "PATCH",
      body,
    }),
    invalidateKeys: [
      queryKey,
      ["job-combination-results"],
    ],
  });
}

export function useAddGroup() {
  return useAppMutation<{ created: boolean }, GroupInput>({
    mutationFn: body => fetchJson(ROUTES.jobGroupsApi, {
      method: "POST",
      body,
    }),
    invalidateKeys: [queryKey],
  });
}
