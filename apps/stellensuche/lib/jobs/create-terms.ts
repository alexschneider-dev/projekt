import { prisma } from "@/lib/prisma";
import { withUserLock } from "@/scripts/jobs/limits.mjs";
import {
  termKey,
  type Term,
} from "./group-csv";


export function createTerms(userId: string, terms: Term[]) {
  // Einzelanlage und CSV verwenden dieselbe Sperre und denselben Vergleich.
  return withUserLock(prisma, userId, async database => {
    const existing = await database.jobGroup.findMany({
      where: {
        userId,
        isScope: false,
      },
      select: { title: true },
    });
    const known = new Set(existing.map(group => termKey(group.title)));
    const fresh = terms.filter(term => !known.has(termKey(term.title)));
    if (!fresh.length) return 0;

    const result = await database.jobGroup.createMany({
      data: fresh.map(term => ({
        ...term,
        userId,
        isScope: false,
      })),
      skipDuplicates: true,
    });
    return result.count;
  });
}
