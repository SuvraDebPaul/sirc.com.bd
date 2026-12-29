// src/app/(dashboard)/login/login-form.tsx
"use client";

import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field, FormAlert, inputClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { type LoginState, login } from "@/lib/auth/actions";

export function LoginForm() {
  const next = useSearchParams().get("next") ?? undefined;
  const [state, action, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <FormAlert>{state.error}</FormAlert> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field label="Username or email">
        {(p) => (
          <input
            {...p}
            name="login"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            defaultValue={state.login}
            className={inputClass}
          />
        )}
      </Field>
      <Field label="Password">
        {(p) => (
          <input
            {...p}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        )}
      </Field>
      <Button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-full"
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
