import { markJobsApplied } from "./mark-applied";
import { prisma } from "@/lib/prisma";
import { parseJobCsv } from "./csv";


export async function applyJobsFromCsv(userId: string, content: string) {
  const {
    urls,
    duplicates,
  } = parseJobCsv(content);

  return prisma.$transaction(async (database) => {
    const existing = await database.jobListing.findMany({
      where: {
        userId,
        url: { in: urls },
      },
      select: { id: true },
    });
    const updated = await markJobsApplied(database, userId, existing.map(job => job.id));

    return {
      applied: updated.count,
      alreadyApplied: existing.length - updated.count,
      notFound: urls.length - existing.length,
      duplicates,
    };
  });
}
