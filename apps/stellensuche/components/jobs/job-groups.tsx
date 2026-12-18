"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { CombinationResultsTable } from "./combination-results-table";
import { GroupCsvUpload } from "./job-csv-upload";
import { Disclosure } from "@/components/ui/disclosure";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/ui/field";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import {
  useAddGroup,
  useGroups,
  useGroupSettings,
} from "@/hooks/jobs/use-job-groups";
import {
  jobGroupSchema,
  type GroupInput,
} from "@/lib/schemas/jobs/jobs.schema";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";


function GroupForm({ scope }: { scope: boolean }) {
  const mutation = useAddGroup();
  const [
    message,
    setMessage,
  ] = useState("");
  const form = useForm<GroupInput>({
    resolver: zodResolver(jobGroupSchema),
    defaultValues: {
      title: "",
      template: "",
    },
  });
  const submit = form.handleSubmit(async values => {
    setMessage("");
    if (scope && !values.template) {
      form.setError("template", { message: ERROR_JOBS.INVALID_SEARCH_URL.message });
      return;
    }
    try {
      const result = await mutation.mutateAsync(values);
      setMessage(result.created ? "Gruppe gespeichert." : "Diese Gruppe existiert bereits.");
      if (result.created) form.reset();
    } catch {
      setMessage(ERROR_JOBS.SAVE_FAILED.message);
    }
  });

  return (
    <Form {...form}>
      <form
        className="space-y-3"
        onSubmit={submit}
        noValidate
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{scope ? "Name des Suchbereichs" : "Suchbegriffe"}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={200}
                  placeholder={scope ? "z. B. Wohnort und Umgebung" : "+Java +Spring +Boot"}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {scope && (
          <FormField
            control={form.control}
            name="template"
            render={({ field }) => (
              <FormItem>
                <FormLabel>StepStone-URL mit den gewünschten Filtern</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="url"
                    maxLength={4096}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
        >
          {scope ? "Große Gruppe hinzufügen" : "Kleine Gruppe hinzufügen"}
        </Button>
        <Text
          variant="meta"
          role="status"
        >
          {message}
        </Text>
      </form>
    </Form>
  );
}

export function JobGroups() {
  const query = useGroups();
  const settings = useGroupSettings();
  if (query.isError) return <FieldError>{ERROR_JOBS.SEARCHES_LOAD_FAILED.message}</FieldError>;
  if (!query.data) return null;

  const {
    groups,
    canImportCsv,
    newestFirst,
    includeSemantic = false,
  } = query.data;
  const visible = groups.filter(group => !group.archived);
  const archived = groups.filter(group => group.archived);
  const active = visible.filter(group => group.active);
  const scopes = active.filter(group => group.isScope).length;
  const terms = active.length - scopes;
  const combinations = scopes * terms;

  return (
    <section className="space-y-4">
      <h2>Kombinierte Suche</h2>
      <Text variant="hint">
        Pro Suchbereich einmal einen gefilterten StepStone-Link einfügen. Beim nächsten Suchlauf
        ersetzt jede aktive kleine Gruppe den Suchtext in allen aktiven Bereichen.
        Der letzte Abruf zeigt je Kombination die erfassten Treffer und Seiten.
      </Text>
      {!canImportCsv && (
        <Text variant="meta">
          Dein Konto erlaubt eine große Gruppe, eine kleine Gruppe und insgesamt 100 Stellen.
          Auch inaktive und archivierte Gruppen und Stellen mit jedem Status zählen mit.
        </Text>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <strong>
          {scopes} {scopes === 1 ? "Bereich" : "Bereiche"} × {terms} {terms === 1 ? "Suchbegriff" : "Suchbegriffe"}
          {" = "}{combinations} {combinations === 1 ? "Kombination" : "Kombinationen"}
        </strong>
        <Button
          variant="outline"
          aria-pressed={newestFirst}
          disabled={settings.isPending}
          onClick={() => settings.mutate({ newestFirst: !newestFirst })}
        >
          Neueste zuerst · {newestFirst ? "Ein" : "Aus"}
        </Button>
        <Button
          variant="outline"
          aria-pressed={includeSemantic}
          disabled={settings.isPending}
          onClick={() => settings.mutate({ includeSemantic: !includeSemantic })}
        >
          Semantische Treffer importieren · {includeSemantic ? "Ein" : "Aus"}
        </Button>
      </div>
      {settings.isError && <FieldError>{ERROR_JOBS.SAVE_FAILED.message}</FieldError>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {[
          true,
          false,
        ].map(scope => (
          <Disclosure
            key={String(scope)}
            title={scope ? "Große Gruppen · Suchbereiche" : "Kleine Gruppen · Suchbegriffe"}
          >
            <div className="space-y-4">
              {(canImportCsv || !groups.some(group => group.isScope === scope)) && <GroupForm scope={scope} />}
              {!scope && canImportCsv && <GroupCsvUpload />}
              {visible.filter(group => group.isScope === scope).map(group => (
                <div
                  key={group.id}
                  className="flex flex-wrap items-center gap-2 border-t pt-2"
                >
                  <span
                    id={`group-${group.id}`}
                    className="grow wrap-anywhere"
                  >
                    {group.title}
                  </span>
                  <Button
                    variant="outline"
                    aria-label={group.title}
                    aria-pressed={group.active}
                    disabled={settings.isPending}
                    onClick={() => settings.mutate({
                      id: group.id,
                      active: !group.active,
                    })}
                  >
                    {group.active ? "Aktiv" : "Inaktiv"}
                  </Button>
                  {!scope && (
                    <Button
                      variant="outline"
                      aria-describedby={`group-${group.id}`}
                      disabled={settings.isPending}
                      onClick={() => settings.mutate({
                        id: group.id,
                        archived: true,
                      })}
                    >
                      Archivieren
                    </Button>
                  )}
                </div>
              ))}
              {!scope && archived.length > 0 && (
                <details className="space-y-3 border-t pt-2">
                  <summary className="cursor-pointer py-2 font-medium">
                    Archivierte Gruppen ({archived.length})
                  </summary>
                  <Text variant="meta">
                    Bisherige Treffer bleiben filterbar. Wiederhergestellte Gruppen sind zunächst inaktiv.
                  </Text>
                  {archived.map(group => (
                    <div
                      key={group.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="wrap-anywhere">{group.title}</span>
                      <Button
                        variant="outline"
                        aria-label={`Wiederherstellen · ${group.title}`}
                        disabled={settings.isPending}
                        onClick={() => settings.mutate({
                          id: group.id,
                          archived: false,
                        })}
                      >
                        Wiederherstellen
                      </Button>
                    </div>
                  ))}
                </details>
              )}
            </div>
          </Disclosure>
        ))}
      </div>
      <h3>Letzte Abrufe</h3>
      <CombinationResultsTable />
    </section>
  );
}
