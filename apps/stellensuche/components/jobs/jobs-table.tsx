"use client";

import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { AppLink } from "@/components/ui/app-link";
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
      <div className="space-y-1">
        <AppLink
          href={row.original.url}
          navigationMode="document"
          target="_blank"
          rel="noopener noreferrer"
        >
          {row.original.url}
        </AppLink>
        {row.original.publishedAt && (
          <p className="text-sm">
            Veröffentlicht am <time dateTime={row.original.publishedAt}>
              {date.format(new Date(row.original.publishedAt))}
            </time>
          </p>
        )}
        {row.original.validThrough && (
          <p className="text-sm text-muted-foreground">
            Gültig bis <time dateTime={row.original.validThrough}>
              {date.format(new Date(row.original.validThrough))}
            </time>
          </p>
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
