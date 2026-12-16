"use client";

import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { AppLink } from "@/components/ui/app-link";
import { Text } from "@/components/ui/text";
import { DataTable } from "@/components/ui/table/data-table";
import { TablePagination } from "@/components/ui/table/table-pagination";
import { JobStatusSelect } from "./job-status-select";
import type {
  JobsPageResult,
} from "@/lib/types/jobs";


const date = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin",
  dateStyle: "medium",
  timeStyle: "short",
});

const columns: ColumnDef<JobsPageResult["items"][number]>[] = [
  {
    accessorKey: "url",
    header: "Stellenlink",
    cell: ({ row }) => (
      <div className="flex flex-col items-start gap-3">
        <AppLink
          href={row.original.url}
          navigationMode="document"
          target="_blank"
          rel="noopener noreferrer"
        >
          {row.original.url}
        </AppLink>
        {row.original.publishedAt && (
          <time
            className="text-sm"
            dateTime={row.original.publishedAt}
            title="Veröffentlichungsdatum"
          >
            {date.format(new Date(row.original.publishedAt))}
          </time>
        )}
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <JobStatusSelect job={row.original} />,
  },
];

export function JobsTable({
  result,
  onPageChange,
}: {
  result: JobsPageResult;
  onPageChange: (page: number) => void;
}) {
  "use no memo";

  const pagination = {
    pageIndex: result.page - 1,
    pageSize: result.pageSize,
  };
  // Die Tabelle bleibt bewusst außerhalb der automatischen React-Memoisierung.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: result.items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
    manualPagination: true,
    pageCount: result.pageCount,
    state: { pagination },
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater(pagination) : updater;
      onPageChange(next.pageIndex + 1);
    },
  });

  return (
    <div className="space-y-4">
      <Text>
        <strong>{result.total.toLocaleString("de-DE")} {result.total === 1 ? "Stelle" : "Stellen"}</strong>
      </Text>
      <DataTable
        table={table}
        label="Gespeicherte Stellen"
        emptyMessage="Keine Stellen für diese Auswahl."
      />
      <TablePagination
        table={table}
        total={result.total}
      />
    </div>
  );
}
