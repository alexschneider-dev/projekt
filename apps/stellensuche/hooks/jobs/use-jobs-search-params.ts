"use client";

import type { JobStatus } from "@prisma/client";
import {
  startTransition,
  useOptimistic,
} from "react";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  jobsQuerySchema,
  type JobsQuery,
} from "@/lib/schemas/jobs/jobs.schema";
import {
  createJobsQueryString,
  createQueryHref,
} from "@/lib/shared/search-params/query-state";


export function useJobsSearchParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const parsed = jobsQuerySchema.safeParse({
    section: searchParams.get("section") ?? undefined,
    term: searchParams.get("term") ?? undefined,
    scope: searchParams.get("scope") ?? undefined,
    sort: searchParams.get("sort") ?? undefined,
    days: searchParams.get("days") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  });
  const current: JobsQuery = parsed.success ? parsed.data : { page: 1 };
  // Schnelle Folgeänderungen müssen auch noch ausstehende Filterwechsel berücksichtigen.
  const [
    filters,
    setFilters,
  ] = useOptimistic(current);

  function setPage(nextPage: number, replace = false) {
    const query = createJobsQueryString(searchParams.toString(), nextPage, filters.status, filters);
    const href = createQueryHref(pathname, query);
    if (replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  }

  function change(values: Partial<JobsQuery>) {
    const next = {
      ...filters,
      ...values,
      page: 1,
    };
    const query = createJobsQueryString(searchParams.toString(), 1, next.status, next);

    startTransition(() => {
      setFilters(next);
      router.push(createQueryHref(pathname, query), { scroll: false });
    });
  }

  return {
    filters,
    setPage,
    setStatus: (status?: JobStatus) => change({ status }),
    setSection: (section?: JobsQuery["section"]) => change({ section }),
    setTerm: (term?: string) => change({ term }),
    setScope: (scope?: string) => change({ scope }),
    setDays: (days?: JobsQuery["days"]) => change({ days }),
    setSort: (sort?: JobsQuery["sort"]) => change({ sort }),
    valid: parsed.success,
  };
}
