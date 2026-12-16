import { recoverImports } from "@/scripts/jobs/recovery.mjs";
import { nextScheduledRun } from "@/scripts/jobs/schedule.mjs";
import { prisma } from "@/lib/prisma";


export async function getJobImportState(userId: string) {
  const state = await prisma.jobImportState.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
  return {
    ...state,
    nextScheduledAt: state.nextScheduledAt?.toISOString() ?? null,
    requestedAt: state.requestedAt?.toISOString() ?? null,
    startedAt: state.startedAt?.toISOString() ?? null,
    finishedAt: state.finishedAt?.toISOString() ?? null,
  };
}

export async function requestJobImport(userId: string) {
  await getJobImportState(userId);

  const result = await prisma.jobImportState.updateMany({
    where: {
      userId,
      requested: false,
      running: false,
    },
    data: {
      requested: true,
      stopRequested: false,
      stopped: false,
      requestedAt: new Date(),
    },
  });
  return { requested: result.count > 0 };
}

export async function stopJobImport(userId: string) {
  return prisma.$transaction(async transaction => {
    const result = await transaction.jobImportState.updateMany({
      where: {
        userId,
        running: true,
      },
      data: { stopRequested: true },
    });
    if (!result.count) return { stopRequested: false };

    const recovered = await recoverImports(transaction, userId);

    return { stopRequested: recovered === 0 };
  });
}

export async function updateJobSchedule(userId: string, scheduleTime: string | null) {
  const data = {
    scheduleTime,
    nextScheduledAt: scheduleTime ? nextScheduledRun(scheduleTime) : null,
  };
  await prisma.jobImportState.upsert({
    where: { userId },
    create: {
      userId,
      ...data,
    },
    update: data,
  });
  return getJobImportState(userId);
}
