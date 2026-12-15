import { requireRole } from "@/lib/auth/api-guard";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import { checkApiRequest } from "@/lib/http/checks";
import { createTerms } from "@/lib/jobs/create-terms";
import { prisma } from "@/lib/prisma";
import {
  groupSettingsSchema,
  jobGroupSchema,
} from "@/lib/schemas/jobs/jobs.schema";


export const GET = apiHandler(async () => {
  const gate = await requireRole();
  if (!gate.ok) return gate.response;

  const groups = await prisma.jobGroup.findMany({
    where: { userId: gate.user.id },
    orderBy: { id: "asc" },
  });
  const settings = await prisma.jobImportState.findUnique({
    where: { userId: gate.user.id },
    select: { newestFirst: true },
  });
  return successResponse({
    newestFirst: settings?.newestFirst ?? true,
    groups,
    canManage: gate.user.role === SUPER_ADMIN,
  });
});

export const POST = apiHandler(async request => {
  const gate = await requireRole(SUPER_ADMIN);
  if (!gate.ok) return gate.response;

  const body = await checkApiRequest(request, jobGroupSchema);
  if (!body.ok) return body.response;

  if (!body.data.template) {
    const count = await createTerms(gate.user.id, [{
      title: body.data.title,
      active: true,
    }]);
    return successResponse({ created: count > 0 });
  }

  const result = await prisma.jobGroup.createMany({
    data: [{
      userId: gate.user.id,
      title: body.data.title,
      template: body.data.template || null,
      isScope: Boolean(body.data.template),
    }],
    skipDuplicates: true,
  });
  return successResponse({ created: result.count > 0 });
});

export const PATCH = apiHandler(async request => {
  const gate = await requireRole(SUPER_ADMIN);
  if (!gate.ok) return gate.response;

  const body = await checkApiRequest(request, groupSettingsSchema);
  if (!body.ok) return body.response;

  if ("newestFirst" in body.data) {
    const userId = gate.user.id;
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
      userId: gate.user.id,
    },
    data: { active: body.data.active },
  });
  return successResponse(group);
});
