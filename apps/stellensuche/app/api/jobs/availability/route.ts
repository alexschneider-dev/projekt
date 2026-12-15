import { requireRole } from "@/lib/auth/api-guard";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import {
  getAvailability,
  startAvailability,
  stopAvailability,
} from "@/lib/jobs/availability";


export const GET = apiHandler(async () => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  return successResponse(await getAvailability(apiGate.user.id));
});

export const POST = apiHandler(async () => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  return successResponse(await startAvailability(apiGate.user.id));
});

export const DELETE = apiHandler(async () => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  return successResponse(await stopAvailability(apiGate.user.id));
});
