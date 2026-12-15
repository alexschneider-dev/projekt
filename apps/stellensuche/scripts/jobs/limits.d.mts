import type {
  PrismaClient,
  Prisma
} from "@prisma/client";


type Database = PrismaClient | Prisma.TransactionClient;
export const USER_SEARCH_LIMIT: 1;
export const USER_JOB_LIMIT: 100;
export function userLimits(database: Database, userId: string): Promise<{
  searches: number;
  jobs: number
}>;
export function remainingJobCapacity(database: Database, userId: string): Promise<number>;
export function withUserLock<T>(
  database: Database,
  userId: string,
  action: (transaction: Prisma.TransactionClient, limits: Awaited<ReturnType<typeof userLimits>>) => Promise<T>
): Promise<T>;
