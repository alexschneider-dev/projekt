"use client";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useDeleteAllJobs } from "@/hooks/jobs/use-jobs-query";


export function DeleteAllJobs() {
  const mutation = useDeleteAllJobs();

  function confirmDeletion() {
    const confirmed = window.confirm(
      "Alle Stellen deines Kontos endgültig löschen? Das betrifft alle Seiten und jeden Status, auch ausgefilterte Stellen. Deine Suchgruppen und dein Zeitplan bleiben erhalten. Du kannst das Löschen nicht rückgängig machen."
    );
    if (confirmed) mutation.mutate();
  }

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        className="text-destructive"
        disabled={mutation.isPending}
        onClick={confirmDeletion}
      >
        {mutation.isPending ? "Stellen werden gelöscht …" : "Alle Stellen löschen"}
      </Button>
      {mutation.isSuccess && (
        <Text
          variant="meta"
          role="status"
        >
          {mutation.data.count === 1
            ? "Eine Stelle gelöscht."
            : `${mutation.data.count.toLocaleString("de-DE")} Stellen gelöscht.`}
        </Text>
      )}
    </div>
  );
}
