"use client";

import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { AppLink } from "@/components/ui/app-link";
import { DataTable } from "@/components/ui/table/data-table";
import { TablePagination } from "@/components/ui/table/table-pagination";
import { Text } from "@/components/ui/text";
import { FieldError } from "@/components/ui/field";
import { ROUTES } from "@/lib/constants/routes";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";
import { fetchJson } from "@/lib/http/fetch-json";
import { combinationResultsQuerySchema } from "@/lib/schemas/jobs/jobs.schema";
import {
  createPageQueryString,
  createQueryHref,
} from "@/lib/shared/search-params/query-state";
import type { CombinationResults } from "@/lib/types/jobs";
import { SearchLastResult } from "./search-last-result";


const columns: ColumnDef<CombinationResults["items"][number]>[] = [
  {
    id: "combination",
    header: "Suchbereich und Suchbegriffe",
    cell: ({ row }) => {
      const {
        lastRequestUrl,
        scope,
        term,
      } = row.original;

      return (
        <div className="space-y-1">
          <strong>{scope.title}</strong>
          <Text>{term.title}</Text>
          {lastRequestUrl && (
            <Text variant="meta">
              <AppLink
                navigationMode="document"
                href={lastRequestUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {lastRequestUrl}
              </AppLink>
            </Text>
          )}
          {(!scope.active || !term.active) && <Text variant="meta">Inaktiv</Text>}
        </div>
      );
    },
  },
  {
    accessorKey: "lastFetchedAt",
    header: "Letzter Abruf",
    cell: ({ row }) => <SearchLastResult search={row.original} />,
  },
];

function Results({ result }: { result: CombinationResults }) {
  "use no memo";

  // Die Tabelle bleibt außerhalb der automatischen React-Memoisierung.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: result.items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: row => `${row.scopeId}-${row.termId}`,
    manualPagination: true,
    pageCount: result.pageCount,
    state: {
      pagination: {
        pageIndex: result.page - 1,
        pageSize: result.pageSize,
      },
    },
  });

  return (
    <div>
      <DataTable
        table={table}
        label="Letzte Abrufe der kombinierten Suche"
        emptyMessage="Noch keine Abrufe gespeichert. Nach der ersten kombinierten Suche erscheinen hier die Ergebnisse."
      />
      {result.pageCount > 1 && (
        <TablePagination
          table={table}
          total={result.total}
          itemLabel="Kombinationen"
        />
      )}
    </div>
  );
}

export function CombinationResultsTable() {
  const params = useSearchParams();
  const parsed = combinationResultsQuerySchema.safeParse({ page: params.get("page") ?? undefined });
  const page = parsed.success ? parsed.data.page : 1;
  const query = useQuery({
    queryKey: [
      "job-combination-results",
      page,
    ],
    queryFn: ({ signal }) => fetchJson<CombinationResults>(
      createQueryHref(ROUTES.jobCombinationResultsApi, createPageQueryString("", page)),
      {
        method: "GET",
        signal,
      }
    ),
  });

  if (query.isPending) return <Text role="status">Abrufe werden geladen …</Text>;
  if (query.isError) return <FieldError>{ERROR_JOBS.COMBINATION_RESULTS_FAILED.message}</FieldError>;

  return <Results result={query.data} />;
}
