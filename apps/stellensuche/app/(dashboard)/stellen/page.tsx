import { JobLinks } from "@/components/jobs/job-links";
import { requireRole } from "@/lib/auth/api-guard";
import { redirectAfterAccessDenied } from "@/lib/auth/access";
import type { JobsSearchParams } from "@/lib/types/jobs";


export default async function JobsPage({ searchParams }: { searchParams: Promise<JobsSearchParams> }) {
  const apiGate = await requireRole();
  if (!apiGate.ok) redirectAfterAccessDenied(apiGate.response);

  return (
    <JobLinks
      userId={apiGate.user.id}
      searchParams={await searchParams}
    />
  );
}
