"use client";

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
import { useLoginForm } from "@/hooks/auth/use-login-form";


export function LoginForm() {
  const {
    form,
    ready,
    busy,
    submit,
  } = useLoginForm();
  const disabled = !ready || busy;
  const serverError = form.formState.errors.root?.server?.message;

  return (
    <Form {...form}>
      <form
        onSubmit={submit}
        aria-busy={disabled}
        noValidate
      >
        <FieldGroup>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>E-Mail</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    autoComplete="username"
                    required
                    maxLength={254}
                    disabled={disabled}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Passwort</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={128}
                    disabled={disabled}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {serverError && (
            <FieldError>
              {serverError}
            </FieldError>
          )}
          <Button
            type="submit"
            disabled={disabled}
            fullWidth
          >
            {busy ? "Anmeldung läuft …" : "Anmelden"}
          </Button>
        </FieldGroup>
      </form>
    </Form>
  );
}
