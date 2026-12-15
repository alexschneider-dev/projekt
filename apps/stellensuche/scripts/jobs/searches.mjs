import {
  combineSearchUrl,
  jobSearchUrlSchema,
} from "../../lib/schemas/jobs/search.mjs";
import {
  createSearch,
  userLimits
} from "./limits.mjs";
import { JOB_ERRORS } from "./errors/index.mjs";


export function validateSearchUrl(value) {
  const result = jobSearchUrlSchema.safeParse(value);
  if (!result.success) throw new Error(JOB_ERRORS.configuration);

  return result.data;
}

export async function loadSearchUrls(database, userId) {
  return [...new Set((await loadSearches(database, userId)).map((search) => search.requestUrl))];
}

export async function loadSearches(database, userId) {
  if (!userId) throw new Error(JOB_ERRORS.user);

  const limits = await userLimits(database, userId);
  const searches = await database.jobSearch.findMany({
    ...(Number.isFinite(limits.searches) ? { take: limits.searches } : {}),
    where: {
      userId,
      active: true,
    },
    orderBy: { id: "asc" },
    select: {
      id: true,
      title: true,
      url: true,
    },
  });
  const single = searches.map((search) => ({
    ...search,
    requestUrl: validateSearchUrl(search.url),
  }));
  if (Number.isFinite(limits.searches)) return single;

  const groups = await database.jobGroup.findMany({
    where: {
      userId,
      active: true,
    },
    orderBy: { id: "asc" },
  });
  const scopes = groups.filter(group => group.isScope);
  const terms = groups.filter(group => !group.isScope);
  if (!terms.length || !scopes.length) return single;

  const settings = await database.jobImportState.findUnique({
    where: { userId },
    select: { newestFirst: true },
  });
  const combined = terms.flatMap(term => scopes.map(scope => ({
    scopeId: scope.id,
    title: `${scope.title} · ${term.title}`,
    requestUrl: combineSearchUrl(scope.template, term.title, settings?.newestFirst),
  })));
  return single.concat(combined);
}

export async function addSearchUrl(database, value, userId) {
  if (!userId) throw new Error(JOB_ERRORS.user);

  const url = validateSearchUrl(value);
  return createSearch(database, { url }, userId);
}
