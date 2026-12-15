import {
  JobStatus,
  Prisma
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { JOB_LINK_SELECT } from "./select";
import type { JobsQuery } from "@/lib/schemas/jobs/jobs.schema";
import type { JobsPageResult } from "@/lib/types/jobs";


export const JOBS_PAGE_SIZE = 100;

export async function listJobs(userId: string, query: JobsQuery): Promise<JobsPageResult> {
  const {
    page: requestedPage,
    status,
    days,
    sort,
  } = query;
  const now = new Date();
  const where: Prisma.JobListingWhereInput = {
    userId,
    ...(query.scope && { scopeIds: { has: Number(query.scope) } }),
    ...(days && {
      publishedAt: {
        gte: new Date(now.getTime() - Number(days) * 86_400_000),
        lte: now,
      },
    }),
    ...(status === undefined ? {} : { status }),
  };

  const orderBy: Prisma.JobListingOrderByWithRelationInput[] = [
    { createdAt: "desc" },
    { id: "desc" },
  ];
  if (sort) {
    orderBy.unshift({
      publishedAt: {
        sort: sort === "newest" ? "desc" : "asc",
        nulls: "last",
      },
    });
  }

  return prisma.$transaction(async (database) => {
    const total = await database.jobListing.count({ where });
    const pendingTotal = await database.jobListing.count({
      where: {
        userId,
        status: JobStatus.PENDING,
      },
    });
    const pageCount = Math.max(1, Math.ceil(total / JOBS_PAGE_SIZE));
    const page = Math.min(requestedPage, pageCount);
    const items = await database.jobListing.findMany({
      where,
      orderBy,
      skip: (page - 1) * JOBS_PAGE_SIZE,
      take: JOBS_PAGE_SIZE,
      select: {
        ...JOB_LINK_SELECT,
        publishedAt: true,
        validThrough: true,
      },
    });

    return {
      items: items.map(({
        publishedAt,
        validThrough,
        ...item
      }) => ({
        ...item,
        ...(publishedAt && { publishedAt: publishedAt.toISOString() }),
        ...(validThrough && { validThrough: validThrough.toISOString() }),
      })),
      page,
      pageSize: JOBS_PAGE_SIZE,
      total,
      pendingTotal,
      pageCount,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
