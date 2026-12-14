import {
  Component,
  computed,
  inject,
  input,
  signal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { MatRipple } from "@angular/material/core";
import { RouterLink } from "@angular/router";
import { interval } from "rxjs";
import type { components } from "./api";
import { Lager } from "./lager";


@Component({
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatRipple,
  ],
  templateUrl: "./uebersicht.html",
})
export class Uebersicht {
  readonly lager = inject(Lager);
  readonly historie = input(false);
  readonly suche = signal("");
  readonly filter = signal("");
  readonly sichtbar = signal(10);
  readonly wartet = signal(false);
  readonly problem = signal("");
  readonly meldung = signal("");
  readonly Date = Date;
  readonly zeit = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  readonly formular = inject(FormBuilder).nonNullable.group({
    artikel: [
      "",
      Validators.pattern(/^[A-Za-z0-9_-]{1,80}$/),
    ],
    richtung: "ZUGANG" as components["schemas"]["Eingabe"]["richtung"],
    menge: 1,
  });
  readonly zeilen = computed(() => {
    const passt = (artikel?: string) => artikel?.toLowerCase().includes(this.suche().trim().toLowerCase());
    if (this.historie()) {
      return this.lager.buchungen().filter(row => passt(row.artikel) &&
        (!this.filter() || (this.filter() === "offen" ? !row.verarbeitetAm : Boolean(row.verarbeitetAm))));
    }

    return this.lager.bestand().filter(row => passt(row.artikel) &&
      (!this.filter() || (this.filter() === "knapp" ? Number(row.menge) < 5 : Number(row.menge) >= 5)));
  });

  constructor() {
    interval(3000).pipe(takeUntilDestroyed()).subscribe(() => {
      if (!document.hidden && this.lager.buchungen().some(row => !row.verarbeitetAm)) void this.lager.laden();
    });
  }

  async buchen() {
    if (this.formular.invalid || this.wartet()) return;
    this.wartet.set(true);
    this.meldung.set("");
    const daten = this.formular.getRawValue();
    const problem = await this.lager.buchen(daten);
    this.wartet.set(false);
    this.problem.set(problem);
    if (problem) return;

    this.meldung.set(daten.artikel + " · " + (daten.richtung === "ZUGANG" ? "+" : "−") + daten.menge + " gebucht.");
    this.formular.reset();
    this.suche.set("");
    this.filter.set("");
  }
}
