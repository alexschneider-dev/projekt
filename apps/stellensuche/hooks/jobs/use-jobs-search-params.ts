"use client";

import type { JobStatus } from "@prisma/client";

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
    scope: searchParams.get("scope") ?? undefined,
    sort: searchParams.get("sort") ?? undefined,
    days: searchParams.get("days") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  });
  const filters: JobsQuery = parsed.success ? parsed.data : { page: 1 };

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
    };
    const query = createJobsQueryString(searchParams.toString(), 1, next.status, next);
    router.push(createQueryHref(pathname, query), { scroll: false });
  }

  return {
    filters,
    setPage,
    setStatus: (status?: JobStatus) => change({ status }),
    setScope: (scope?: string) => change({ scope }),
    setDays: (days?: JobsQuery["days"]) => change({ days }),
    setSort: (sort?: JobsQuery["sort"]) => change({ sort }),
    valid: parsed.success,
  };
}
