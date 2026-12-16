import type {
  PrismaClient,
  Prisma
} from "@prisma/client";


type Database = PrismaClient | Prisma.TransactionClient;
type ImportResult = { skipped: true } | {
  skipped: false;
  inserted: number;
  stopped?: boolean;
};
type LockClient = {
  query(query: string, values: number[]): Promise<{ rows: { locked?: boolean }[] }>;
};
export function saveNewUrls(
  database: Database,
  urls: string[],
  userId: string,
  dates?: ReadonlyMap<string, {
    publishedAt?: Date;
    validThrough?: Date;
  }>,
  scopeId?: number,
  termId?: number,
  sections?: ReadonlyMap<string, string | null>
): Promise<number>;
export function importJobs(
  database: Database,
  lockClient: LockClient,
  loadPage: ((url: URL, wait?: unknown, signal?: AbortSignal) => Promise<string>) | undefined,
  userId: string,
  scheduledAt?: Date
): Promise<ImportResult>;
