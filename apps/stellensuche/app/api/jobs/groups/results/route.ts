import { requireRole } from "@/lib/auth/api-guard";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import { checkApiQuery } from "@/lib/http/checks";
import { listCombinationResults } from "@/lib/jobs/combination-results";
import { combinationResultsQuerySchema } from "@/lib/schemas/jobs/jobs.schema";


export const GET = apiHandler(async request => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const query = await checkApiQuery(request, combinationResultsQuerySchema);
  if (!query.ok) return query.response;

  return successResponse(await listCombinationResults(apiGate.user.id, query.data.page));
});
