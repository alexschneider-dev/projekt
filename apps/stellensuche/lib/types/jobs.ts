import type { listCombinationResults } from "@/lib/jobs/combination-results";
import type { Prisma } from "@prisma/client";
import type { JOB_LINK_SELECT } from "@/lib/jobs/select";
import type { applyJobsFromCsv } from "@/lib/jobs/apply-csv";
import type {
  getJobImportState,
  requestJobImport,
  stopJobImport,
} from "@/lib/jobs/import-state";


export type JobLink = Prisma.JobListingGetPayload<{ select: typeof JOB_LINK_SELECT }>;

export type CombinationResults = Awaited<ReturnType<typeof listCombinationResults>>;
export type ApplyJobsCsvResult = Awaited<ReturnType<typeof applyJobsFromCsv>>;
export type JobImportStateResult = Awaited<ReturnType<typeof getJobImportState>>;
export type StopJobImportResult = Awaited<ReturnType<typeof stopJobImport>>;
export type RequestJobImportResult = Awaited<ReturnType<typeof requestJobImport>>;

export type JobsSearchParams = Record<string, string | string[] | undefined>;

export type JobsPageResult = {
  sections: NonNullable<import("@/lib/schemas/jobs/jobs.schema").JobsQuery["section"]>[];
  items: (JobLink & {
    publishedAt?: string;
    validThrough?: string;
  })[];
  page: number;
  pageSize: number;
  total: number;
  pendingTotal: number;
  pageCount: number;
};
