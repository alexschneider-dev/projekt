import { JobLinks } from "@/components/jobs/job-links";
import { requireRole } from "@/lib/auth/api-guard";
import { redirectAfterAccessDenied } from "@/lib/auth/access";


export default async function JobsPage({ searchParams }: PageProps<"/stellen">) {
  const apiGate = await requireRole();
  if (!apiGate.ok) redirectAfterAccessDenied(apiGate.response);

  return (
    <JobLinks
      userId={apiGate.user.id}
      searchParams={await searchParams}
    />
  );
}
