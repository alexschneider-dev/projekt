import type { PrismaClient } from "@prisma/client";
import type { Client } from "pg";


export function checkNextListing(
  database: PrismaClient,
  lockClient: Client,
  loadPage?: (url: string) => Promise<string>
): Promise<boolean>;
