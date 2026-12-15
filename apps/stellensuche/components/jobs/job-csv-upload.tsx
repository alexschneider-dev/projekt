"use client";

import type { ReactNode } from "react";
import type { ApplyJobsCsvResult } from "@/lib/types/jobs";
import { ROUTES } from "@/lib/constants/routes";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import {
  FieldError,
  FieldGroup,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { useJobCsvForm } from "@/hooks/jobs/use-job-csv-form";


function CsvUpload<Result>({
  route,
  queryKey,
  label,
  renderResult,
}: {
  route: string;
  queryKey: string;
  label: string;
  renderResult: (result: Result) => ReactNode;
}) {
  const {
    form,
    submit,
    result,
    resetResult,
    busy,
    ready,
  } = useJobCsvForm<Result>(route, queryKey);
  const serverError = form.formState.errors.root?.server?.message;

  return (
    <Form {...form}>
      <form
        onSubmit={submit}
        aria-busy={busy}
        noValidate
      >
        <FieldGroup>
          <FormField
            control={form.control}
            name="file"
            render={({ field }) => (
              <FormItem>
                <FormLabel>CSV-Datei</FormLabel>
                <FormControl>
                  <Input
                    type="file"
                    accept=".csv,text/csv"
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    onChange={(event) => {
                      field.onChange(event.target.files?.[0]);
                      form.clearErrors("root");
                      resetResult();
                    }}
                    disabled={!ready || busy}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {serverError && <FieldError>{serverError}</FieldError>}
          <Button
            type="submit"
            disabled={!ready || busy}
          >
            {busy ? "Wird abgeglichen …" : label}
          </Button>
          {result && (
            <Text role="status">
              {renderResult(result)}
            </Text>
          )}
        </FieldGroup>
      </form>
    </Form>
  );
}

function CsvSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="max-w-md rounded-lg border border-border px-4 open:pb-4">
      <summary className="cursor-pointer py-3 text-sm font-medium focus-visible:outline-primary">
        {title}
      </summary>
      {children}
    </details>
  );
}

export function JobCsvUpload() {
  return (
    <CsvSection title="Bewerbungen aus CSV übernehmen">
      <Text variant="intro">
        Eine Spalte mit einem Link pro Zeile, optional mit Kopfzeile URL oder Link.
        Höchstens 2 MB und 10.000 Links. Vorhandene Stellen erhalten den Status „Beworben“.
      </Text>
      <CsvUpload<ApplyJobsCsvResult>
        route={ROUTES.jobsCsvApi}
        queryKey="jobs"
        label="CSV abgleichen"
        renderResult={result => (
          <>
            {result.applied} neu als beworben gespeichert · {result.alreadyApplied} bereits beworben · {result.notFound} nicht gefunden
            {" · "}{result.duplicates} doppelte Links übersprungen
          </>
        )}
      />
    </CsvSection>
  );
}

type GroupCsvResult = {
  created: number;
  existing: number;
  duplicates: number;
};

export function GroupCsvUpload() {
  return (
    <CsvSection title="Kleine Gruppen aus CSV">
      <Text variant="intro">
        Eine Spalte mit einer Suchgruppe pro Zeile, optional mit der Kopfzeile „Suchgruppe“.
        Neue Gruppen sind aktiv. Beim CSV-Export des Blatts „StepStone Suchgruppen“ gilt
        für neue kleine Gruppen das jeweilige Häkchen. Bestehende Gruppen bleiben unverändert.
        Maximal 2 MB und 10.000 Gruppen.
      </Text>
      <CsvUpload<GroupCsvResult>
        route={ROUTES.jobGroupsCsvApi}
        queryKey="job-groups"
        label="Kleine Gruppen importieren"
        renderResult={result => (
          <>
            {result.created} neu erstellt · {result.existing} bereits vorhanden · {result.duplicates} doppelte Zeilen übersprungen
          </>
        )}
      />
    </CsvSection>
  );
}
