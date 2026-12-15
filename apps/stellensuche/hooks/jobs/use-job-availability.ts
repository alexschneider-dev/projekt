"use client";

import { useEffect } from "react";
import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { availabilityQueryKey } from "@/lib/jobs/query-keys";
import { ROUTES } from "@/lib/constants/routes";
import { fetchJson } from "@/lib/http/fetch-json";
import { useAppMutation } from "@/lib/query/use-app-mutation";
import type {
  getAvailability,
  startAvailability,
  stopAvailability,
} from "@/lib/jobs/availability";


type Availability = Awaited<ReturnType<typeof getAvailability>>;
type ActionResult = Awaited<ReturnType<typeof startAvailability | typeof stopAvailability>>;

export function useJobAvailability() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: availabilityQueryKey,
    queryFn: ({ signal }) => fetchJson<Availability>(ROUTES.jobsAvailabilityApi, {
      method: "GET",
      signal,
    }),
    refetchInterval: query => {
      const state = query.state.data?.state;
      if (state?.active) return 5000;

      if (!state?.waitMs) return false;

      return Math.max(1000, query.state.dataUpdatedAt + state.waitMs - Date.now());
    },
  });
  const action = useAppMutation<ActionResult, "POST" | "DELETE">({
    mutationFn: method => fetchJson(ROUTES.jobsAvailabilityApi, { method }),
    invalidateKeys: [availabilityQueryKey],
  });
  const state = query.data?.state;
  const expired = state?.expired;

  useEffect(() => {
    if (expired) void client.invalidateQueries({ queryKey: ["jobs"] });
  }, [
    client,
    expired,
  ]);

  return {
    query,
    action,
    state,
  };
}
