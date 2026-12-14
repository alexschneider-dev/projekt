import {
  Component,
  inject,
  signal,
} from "@angular/core";
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { bootstrapApplication } from "@angular/platform-browser";
import {
  provideRouter,
  RouterOutlet,
  withComponentInputBinding,
} from "@angular/router";
import { Lager } from "./lager";
import { Uebersicht } from "./uebersicht";


@Component({
  selector: "lager-app",
  imports: [
    RouterOutlet,
    ReactiveFormsModule,
  ],
  templateUrl: "./anmeldung.html",
})
class App {
  readonly lager = inject(Lager);
  readonly wartet = signal(false);
  readonly login = inject(FormBuilder).nonNullable.group({
    name: ["lager", Validators.required],
    passwort: ["", Validators.required],
  });

  async anmelden() {
    if (this.login.invalid || this.wartet()) return;
    const {
      name,
      passwort,
    } = this.login.getRawValue();

    this.wartet.set(true);
    await this.lager.anmelden(name, passwort);
    this.login.controls.passwort.reset();
    this.wartet.set(false);
  }
}

bootstrapApplication(App, {
  providers: [
    provideRouter(
      [
        {
          path: "",
          component: Uebersicht,
          data: { historie: false },
        },
        {
          path: "buchungen",
          component: Uebersicht,
          data: { historie: true },
        },
        {
          path: "**",
          redirectTo: "",
        },
      ],
      withComponentInputBinding(),
    ),
  ],
});
