import type { JobsQuery } from "@/lib/schemas/jobs/jobs.schema";
import type { JobStatus } from "@prisma/client";


export function setOrDelete(params: URLSearchParams, key: string, value?: string) {
  params.delete(key);
  if (value) params.set(key, value);
}

export function createPageQueryString(current: string, page: number) {
  const params = new URLSearchParams(current);
  setOrDelete(params, "page", page > 1 ? String(page) : undefined);
  return params.toString();
}

export function createQueryHref(pathname: string, query: string) {
  return query ? `${pathname}?${query}` : pathname;
}

export function createJobsQueryString(
  current: string,
  page: number,
  status?: JobStatus,
  options: Pick<JobsQuery, "sort" | "days" | "scope" | "term" | "section"> = {},
) {
  const params = new URLSearchParams(createPageQueryString(current, page));
  setOrDelete(params, "scope", options.scope);
  setOrDelete(params, "term", options.term);
  setOrDelete(params, "section", options.section);
  setOrDelete(params, "days", options.days);
  setOrDelete(params, "sort", options.sort);
  setOrDelete(params, "status", status === undefined ? undefined : String(status));
  return params.toString();
}
