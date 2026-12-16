import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";


const pageSize = 25;

export function listCombinationResults(userId: string, requestedPage: number) {
  const where = {
    userId,
    term: { archived: false },
  };

  return prisma.$transaction(async database => {
    const total = await database.jobCombinationResult.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, pageCount);
    const group = {
      select: {
        title: true,
        active: true,
      },
    };
    const results = await database.jobCombinationResult.findMany({
      where,
      omit: { userId: true },
      include: {
        scope: group,
        term: group,
      },
      orderBy: [
        { lastFetchedAt: "desc" },
        { scopeId: "asc" },
        { termId: "asc" },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      items: results.map(result => ({
        ...result,
        lastFetchedAt: result.lastFetchedAt.toISOString(),
      })),
      page,
      pageSize,
      pageCount,
      total,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
