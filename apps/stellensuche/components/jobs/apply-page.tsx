"use client";

import { JobStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useApplyPage } from "@/hooks/jobs/use-jobs-query";
import type { JobsPageResult } from "@/lib/types/jobs";


export function ApplyPage({ result }: { result: JobsPageResult | undefined }) {
  const mutation = useApplyPage();
  const ids = result?.items.filter(job => job.status !== JobStatus.BEWORBEN).map(job => job.id) ?? [];

  function confirmApply() {
    const selection = ids.length === 1 ? "Eine Stelle" : `${ids.length} Stellen`;
    const confirmed = window.confirm(
      `${selection} auf Seite ${result?.page} als „Beworben“ markieren? Dabei wird der bisherige Status überschrieben.`
    );
    if (confirmed) mutation.mutate({ ids });
  }

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        disabled={mutation.isPending || !ids.length}
        onClick={confirmApply}
      >
        {mutation.isPending ? "Wird gespeichert …" : "Stellen dieser Seite als beworben markieren"}
      </Button>
      {mutation.isSuccess && (
        <Text
          variant="meta"
          role="status"
        >
          {mutation.data.count === 1
            ? "Eine Stelle als beworben markiert."
            : `${mutation.data.count} Stellen als beworben markiert.`}
        </Text>
      )}
    </div>
  );
}
