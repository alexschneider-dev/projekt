import { combineSearchUrl } from "../../lib/schemas/jobs/search.mjs";
import { userLimits } from "./limits.mjs";
import { JOB_ERRORS } from "./errors/index.mjs";


export async function loadSearches(database, userId) {
  if (!userId) throw new Error(JOB_ERRORS.user);

  const limits = await userLimits(database, userId);
  const groups = await database.jobGroup.findMany({
    where: { userId },
    orderBy: { id: "asc" },
  });
  // Auch inaktive Gruppen belegen das Kontingent bei einem Rollenwechsel.
  const available = isScope => groups.filter(group => group.isScope === isScope)
    .slice(0, limits.searches).filter(group => group.active && !group.archived);
  const scopes = available(true);
  const terms = available(false);
  if (!terms.length || !scopes.length) return [];

  const settings = await database.jobImportState.findUnique({
    where: { userId },
    select: { newestFirst: true, includeSemantic: true },
  });

  return terms.flatMap(term => scopes.map(scope => ({
    scopeId: scope.id,
    includeSemantic: settings?.includeSemantic ?? false,
    termId: term.id,
    title: `${scope.title} · ${term.title}`,
    requestUrl: combineSearchUrl(scope.template, term.title, settings?.newestFirst),
  })));
}
