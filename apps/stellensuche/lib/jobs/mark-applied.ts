import {
  JobStatus,
  type Prisma,
} from "@prisma/client";
import type { ApplyPageInput } from "@/lib/schemas/jobs/jobs.schema";


export function markJobsApplied(database: Prisma.TransactionClient, userId: string, ids: ApplyPageInput["ids"]) {
  return database.jobListing.updateMany({
    where: {
      userId,
      id: { in: ids },
      status: { not: JobStatus.BEWORBEN },
    },
    data: { status: JobStatus.BEWORBEN },
  });
}
