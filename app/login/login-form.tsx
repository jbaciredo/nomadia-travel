"use client";

import { useActionState, useState } from "react";

import { signIn, type SignInState } from "@/app/auth-actions";

const initialState: SignInState = { error: null };

const inputClass =
  "h-12 rounded-md border border-field bg-white px-3.5 text-base text-ink placeholder:text-muted";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  // Controlled so the email survives a failed attempt (React resets uncontrolled fields after a form action).
  const [email, setEmail] = useState("");

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-7">
      <div className="flex flex-col gap-2.5">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight">Sign in to the support desk</h1>
        <p className="text-[17px] leading-normal text-muted">Your board shows the tickets routed to your team.</p>
      </div>

      <form action={formAction} className="flex flex-col gap-4.5" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-[15px] font-semibold">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
            aria-describedby={state.error ? "sign-in-error" : undefined}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-[15px] font-semibold">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
            aria-describedby={state.error ? "sign-in-error" : undefined}
          />
        </div>
        {state.error && (
          <p id="sign-in-error" role="alert" className="text-[15px] font-semibold text-danger">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-1.5 h-[50px] cursor-pointer rounded-md bg-ink text-base font-bold text-paper disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
