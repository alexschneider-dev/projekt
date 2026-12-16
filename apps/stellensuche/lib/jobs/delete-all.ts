import { createApiError } from "@/lib/http/errors";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";
import { prisma } from "@/lib/prisma";
import { withUserLock } from "@/scripts/jobs/limits.mjs";


export function deleteAllJobs(userId: string) {
  return withUserLock(prisma, userId, async database => {
    const search = await database.jobImportState.findUnique({
      where: { userId },
      select: {
        requested: true,
        running: true,
      },
    });
    const check = await database.jobAvailability.findUnique({
      where: { userId },
      select: { active: true },
    });
    if (search?.requested || search?.running || check?.active) {
      throw createApiError(ERROR_JOBS.DELETE_BUSY);
    }

    return database.jobListing.deleteMany({ where: { userId } });
  });
}
