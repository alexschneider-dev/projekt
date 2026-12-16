import type { Prisma } from "@prisma/client";


export const LOCK_ID: number;
export function recoverImports(transaction: Prisma.TransactionClient, userId?: string): Promise<number>;
