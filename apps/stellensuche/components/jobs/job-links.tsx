import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import { QueryProvider } from "@/components/ui/query-provider";
import { getAvailability } from "@/lib/jobs/availability";
import { listJobs } from "@/lib/jobs/list";
import {
  availabilityQueryKey,
  jobsQueryKey,
} from "@/lib/jobs/query-keys";
import { jobsQuerySchema } from "@/lib/schemas/jobs/jobs.schema";
import type { JobsSearchParams } from "@/lib/types/jobs";
import { JobsContent } from "./jobs-content";


export async function JobLinks({
  userId,
  searchParams,
}: {
  userId: string;
  searchParams: JobsSearchParams;
}) {
  const params = Object.fromEntries(Object.entries(searchParams).map(([
    key,
    value,
  ]) => [
    key,
    Array.isArray(value) ? value[0] : value,
  ]));
  const parsed = jobsQuerySchema.safeParse(params);
  const filters = parsed.success ? parsed.data : { page: 1 };

  // Der Cache gehört nur zu dieser Anfrage. Bei Fehlern übernimmt die jeweilige Client-Abfrage.
  const client = new QueryClient();
  await Promise.all([
    client.prefetchQuery({
      queryKey: jobsQueryKey(filters),
      queryFn: () => listJobs(userId, filters),
    }),
    client.prefetchQuery({
      queryKey: availabilityQueryKey,
      queryFn: () => getAvailability(userId),
    }),
  ]);

  return (
    <QueryProvider>
      <HydrationBoundary state={dehydrate(client)}>
        <JobsContent />
      </HydrationBoundary>
    </QueryProvider>
  );
}
