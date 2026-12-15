"use client";

import {
  useId,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  jobPeriodSchema,
  type JobsQuery,
} from "@/lib/schemas/jobs/jobs.schema";


const orders = {
  found: "Neueste Funde zuerst",
  newest: "Neueste Veröffentlichungen zuerst",
  oldest: "Älteste Veröffentlichungen zuerst",
} as const;

export function JobsOrder({
  filters,
  setDays,
  setSort,
}: {
  filters: JobsQuery;
  setDays: (days?: JobsQuery["days"]) => void;
  setSort: (sort?: JobsQuery["sort"]) => void;
}) {
  const periodId = useId();
  const optionsId = useId();
  const [open, setOpen] = useState(false);
  const selected = filters.sort ?? "found";

  return (
    <>
      <div className="w-full space-y-2 sm:max-w-xs">
        <Label htmlFor={periodId}>Veröffentlicht</Label>
        <Select
          id={periodId}
          value={filters.days ?? ""}
          onChange={({ target }) => setDays(target.value ? jobPeriodSchema.parse(target.value) : undefined)}
        >
          <option value="">Alle Zeiträume</option>
          {jobPeriodSchema.options.map(days => (
            <option
              key={days}
              value={days}
            >
              {days === "1" ? "Letzte 24 Stunden" : `Letzte ${days} Tage`}
            </option>
          ))}
        </Select>
      </div>
      <Button
        variant="outline"
        aria-expanded={open}
        aria-controls={optionsId}
        onClick={() => setOpen(!open)}
      >
        Sortierung · {orders[selected]}
      </Button>
      <div
        id={optionsId}
        hidden={!open}
        className="w-full"
      >
        <div
          role="group"
          aria-label="Sortierung auswählen"
          className="flex flex-wrap gap-2"
        >
          {(["found", "newest", "oldest"] as const).map(key => (
            <Button
              key={key}
              variant={selected === key ? "primary" : "outline"}
              aria-pressed={selected === key}
              onClick={() => {
                setSort(key === "found" ? undefined : key);
                setOpen(false);
              }}
            >
              {orders[key]}
            </Button>
          ))}
        </div>
      </div>
    </>
  );
}
