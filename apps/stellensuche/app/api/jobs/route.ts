import { requireRole } from "@/lib/auth/api-guard";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import {
  checkApiQuery,
  checkApiRequest,
} from "@/lib/http/checks";
import {
  applyPageSchema,
  deleteAllJobsSchema,
  jobsQuerySchema,
  updateJobStatusSchema,
} from "@/lib/schemas/jobs/jobs.schema";
import { deleteAllJobs } from "@/lib/jobs/delete-all";
import { markJobsApplied } from "@/lib/jobs/mark-applied";
import { listJobs } from "@/lib/jobs/list";
import { prisma } from "@/lib/prisma";
import { JOB_LINK_SELECT } from "@/lib/jobs/select";


export const GET = apiHandler(async (request) => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const query = await checkApiQuery(request, jobsQuerySchema);
  if (!query.ok) return query.response;

  const result = await listJobs(apiGate.user.id, query.data);
  const response = successResponse(result);

  return response;
});

export const POST = apiHandler(async (request) => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const body = await checkApiRequest(request, applyPageSchema);
  if (!body.ok) return body.response;

  const result = await markJobsApplied(prisma, apiGate.user.id, body.data.ids);

  return successResponse(result);
});

export const PATCH = apiHandler(async (request) => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const body = await checkApiRequest(request, updateJobStatusSchema);
  if (!body.ok) return body.response;

  const result = await prisma.jobListing.update({
    where: {
      id: body.data.id,
      userId: apiGate.user.id,
    },
    data: { status: body.data.status },
    select: JOB_LINK_SELECT,
  });
  return successResponse(result);
});

export const DELETE = apiHandler(async (request) => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const body = await checkApiRequest(request, deleteAllJobsSchema);
  if (!body.ok) return body.response;

  return successResponse(await deleteAllJobs(apiGate.user.id));
});
