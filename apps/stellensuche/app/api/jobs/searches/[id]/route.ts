import { requireRole } from "@/lib/auth/api-guard";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import {
  checkApiParams,
  checkApiRequest,
} from "@/lib/http/checks";
import {
  jobSearchParamsSchema,
  updateJobSearchSchema,
} from "@/lib/schemas/jobs/jobs.schema";
import { updateJobSearch } from "@/lib/jobs/searches";


export const PATCH = apiHandler(async (request, context: { params: Promise<{ id: string }> }) => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const params = await checkApiParams(await context.params, jobSearchParamsSchema);
  if (!params.ok) return params.response;
  const body = await checkApiRequest(request, updateJobSearchSchema);
  if (!body.ok) return body.response;

  return successResponse(await updateJobSearch(apiGate.user.id, params.data.id, body.data));
});
