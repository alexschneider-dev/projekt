import { requireRole } from "@/lib/auth/api-guard";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import { checkApiRequest } from "@/lib/http/checks";
import { createGroup } from "@/lib/jobs/create-groups";
import { prisma } from "@/lib/prisma";
import {
  groupSettingsSchema,
  jobGroupSchema,
} from "@/lib/schemas/jobs/jobs.schema";


export const GET = apiHandler(async () => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const groups = await prisma.jobGroup.findMany({
    where: { userId: apiGate.user.id },
    orderBy: { id: "asc" },
  });
  const settings = await prisma.jobImportState.findUnique({
    where: { userId: apiGate.user.id },
    select: { newestFirst: true, includeSemantic: true },
  });

  return successResponse({
    newestFirst: settings?.newestFirst ?? true,
    includeSemantic: settings?.includeSemantic ?? false,
    groups,
    canImportCsv: apiGate.user.role === SUPER_ADMIN,
  });
});

export const POST = apiHandler(async request => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const body = await checkApiRequest(request, jobGroupSchema);
  if (!body.ok) return body.response;

  const count = await createGroup(apiGate.user.id, body.data);

  return successResponse({ created: count > 0 });
});

export const PATCH = apiHandler(async request => {
  const apiGate = await requireRole();
  if (!apiGate.ok) return apiGate.response;

  const body = await checkApiRequest(request, groupSettingsSchema);
  if (!body.ok) return body.response;

  if ("newestFirst" in body.data || "includeSemantic" in body.data) {
    const userId = apiGate.user.id;
    await prisma.jobImportState.upsert({
      where: { userId },
      create: {
        userId,
        ...body.data,
      },
      update: body.data,
    });

    return successResponse(body.data);
  }

  const group = await prisma.jobGroup.update({
    where: {
      id: body.data.id,
      userId: apiGate.user.id,
      ...("archived" in body.data ? { isScope: false } : { archived: false }),
    },
    data: "archived" in body.data ? {
      archived: body.data.archived,
      active: false,
    } : { active: body.data.active },
  });

  return successResponse(group);
});
