import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { nextScheduledRun } from "@/scripts/jobs/schedule.mjs";
import { withUserLock } from "@/scripts/jobs/limits.mjs";


export async function getAvailability(userId: string) {
  const state = await prisma.jobAvailability.findUnique({
    where: { userId },
    select: {
      nextAllowedAt: true,
      total: true,
      processed: true,
      expired: true,
      unclear: true,
      active: true,
      stopped: true,
      blocked: true,
    },
  });

  if (!state) return { state: null };

  const {
    nextAllowedAt,
    ...progress
  } = state;
  return {
    state: {
      ...progress,
      waitMs: Math.max(0, nextAllowedAt.getTime() - Date.now()),
    },
  };
}

export function startAvailability(userId: string) {
  return withUserLock(prisma, userId, async (transaction) => {
    const current = await transaction.jobAvailability.findUnique({
      where: { userId },
      select: {
        active: true,
        nextAllowedAt: true,
      },
    });
    const now = new Date();
    if (current && (current.active || current.nextAllowedAt > now)) return { started: false };

    const jobs = await transaction.jobListing.findMany({
      where: {
        userId,
        status: "PENDING",
      },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    if (!jobs.length) return { started: false };

    const data = {
      nextAllowedAt: nextScheduledRun("00:00", now),
      runId: randomUUID(),
      jobIds: jobs.map(job => job.id),
      total: jobs.length,
      processed: 0,
      expired: 0,
      unclear: 0,
      active: true,
      stopped: false,
      blocked: false,
    };
    await transaction.jobAvailability.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
      },
      update: data,
    });

    return { started: true };
  });
}

export async function stopAvailability(userId: string) {
  const result = await prisma.jobAvailability.updateMany({
    where: {
      userId,
      active: true,
    },
    data: {
      active: false,
      stopped: true,
      jobIds: [],
    },
  });

  return { stopped: result.count > 0 };
}
