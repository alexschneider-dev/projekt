import { createApiError } from "@/lib/http/errors";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";
import { prisma } from "@/lib/prisma";
import type { GroupInput } from "@/lib/schemas/jobs/jobs.schema";
import { withUserLock } from "@/scripts/jobs/limits.mjs";
import {
  termKey,
  type Term,
} from "./group-csv";


export function createGroup(userId: string, input: GroupInput) {
  return createGroups(userId, [{
    title: input.title,
    active: true,
  }], input.template || null);
}

export function createGroups(userId: string, groups: Term[], template: string | null = null) {
  const isScope = template !== null;

  // Einzelanlage und CSV prüfen auch deaktivierte Gruppen unter derselben Benutzersperre.
  return withUserLock(prisma, userId, async (database, limits) => {
    const existing = await database.jobGroup.findMany({
      where: {
        userId,
        isScope,
      },
      select: { title: true },
    });
    const key = (title: string) => isScope ? title : termKey(title);
    const known = new Set(existing.map(group => key(group.title)));
    const fresh = groups.filter(group => !known.has(key(group.title)));
    if (!fresh.length) return 0;
    if (existing.length + fresh.length > limits.searches) throw createApiError(ERROR_JOBS.SEARCH_LIMIT);

    const result = await database.jobGroup.createMany({
      data: fresh.map(group => ({
        ...group,
        userId,
        isScope,
        template,
      })),
      skipDuplicates: true,
    });
    return result.count;
  });
}
