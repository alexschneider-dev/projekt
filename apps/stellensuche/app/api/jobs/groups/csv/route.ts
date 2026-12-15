import { requireRole } from "@/lib/auth/api-guard";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import {
  apiHandler,
  successResponse,
} from "@/lib/http";
import { checkApiRequest } from "@/lib/http/checks";
import { jobCsvSchema } from "@/lib/schemas/jobs/csv.schema";
import { parseGroupCsv } from "@/lib/jobs/group-csv";
import { createGroups } from "@/lib/jobs/create-groups";


export const POST = apiHandler(async request => {
  const apiGate = await requireRole(SUPER_ADMIN);
  if (!apiGate.ok) return apiGate.response;

  const body = await checkApiRequest(request, jobCsvSchema, true);
  if (!body.ok) return body.response;

  const { terms, duplicates } = parseGroupCsv(await body.data.file.text());
  const created = await createGroups(apiGate.user.id, terms);
  return successResponse({
    created,
    existing: terms.length - created,
    duplicates,
  });
});
