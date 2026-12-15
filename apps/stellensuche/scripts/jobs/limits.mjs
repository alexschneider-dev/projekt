import { SUPER_ADMIN } from "../../lib/auth/role-values.mjs";


export const USER_SEARCH_LIMIT = 1;
export const USER_JOB_LIMIT = 100;

export async function userLimits(database, userId) {
  const user = await database.user.findUniqueOrThrow({
    where: { id: userId },
    select: { role: true },
  });
  return {
    searches: user.role === SUPER_ADMIN ? Infinity : USER_SEARCH_LIMIT,
    jobs: user.role === SUPER_ADMIN ? Infinity : USER_JOB_LIMIT,
  };
}

export async function withUserLock(database, userId, action) {
  const run = async (transaction) => {
    await transaction.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    return action(transaction, await userLimits(transaction, userId));
  };
  // Auch innerhalb einer bereits geöffneten Prisma-Transaktion nutzbar.
  return database.$transaction ? database.$transaction(run) : run(database);
}

export async function remainingJobCapacity(database, userId) {
  const limits = await userLimits(database, userId);
  if (!Number.isFinite(limits.jobs)) return Infinity;
  return Math.max(0, limits.jobs - await database.jobListing.count({ where: { userId } }));
}
