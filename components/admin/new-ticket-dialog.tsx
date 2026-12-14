"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";

import { createManualTicket, type ManualTicketState } from "@/app/admin/actions";
import type { CategoryOption } from "@/lib/tickets/admin-rows";
import { MANUAL_LIMITS, type ManualTicketField } from "@/lib/tickets/manual-ticket";

type Created = Extract<ManualTicketState, { status: "created" }>;

function outcomeMessage({ classification, categorySlug }: Created, categories: CategoryOption[]): string {
  if (classification === "low_confidence") return "Pending review — not assigned";
  if (classification === "unclassified") {
    return "Created, but not classified yet. You can retry it from the Unclassified panel.";
  }
  const category = categories.find((candidate) => candidate.slug === categorySlug);
  return category ? `Routed to ${category.name} — ${category.ownerName ?? "No owner"}` : "Routed to its owner";
}

const fieldClass = "w-full min-w-0 rounded-md border border-field bg-white px-3 aria-invalid:border-danger";
const inputClass = `${fieldClass} h-11 text-[15px]`;
const secondary =
  "h-11 cursor-pointer rounded-md border border-field bg-white px-4 text-[15px] font-semibold hover:border-ink";
const primary =
  "inline-flex h-11 cursor-pointer items-center rounded-md bg-ink px-4.5 text-[15px] font-bold text-paper";

function TicketForm({ categories, close }: { categories: CategoryOption[]; close: () => void }) {
  const [state, formAction, pending] = useActionState(createManualTicket, { status: "idle" });

  if (state.status === "created") {
    return (
      <div className="flex flex-col gap-5">
        <p role="status" className="rounded-[10px] border border-[#B9BFB5] bg-white px-4.5 py-4 text-[17px] font-bold">
          {outcomeMessage(state, categories)}
        </p>
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={close} className={secondary}>
            Close
          </button>
          <Link href={`/tickets/${state.ticketId}`} onClick={close} className={primary}>
            Open ticket
          </Link>
        </div>
      </div>
    );
  }

  // React resets a form after its action: after an error, the typed values come back as the defaults.
  const values = state.status === "invalid" || state.status === "error" ? state.values : undefined;
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  const control = (name: ManualTicketField) => ({
    id: `new-ticket-${name}`,
    name,
    defaultValue: values?.[name],
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const field = (name: ManualTicketField, label: string, input: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`new-ticket-${name}`} className="text-sm font-semibold">
        {label}
      </label>
      {input}
      {errors[name] && (
        <p id={`${name}-error`} className="text-sm font-semibold text-danger">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form action={formAction} noValidate className="flex flex-col gap-3.5">
      <div className="grid gap-3 sm:grid-cols-2">
        {field(
          "fromName",
          "Sender name",
          <input type="text" maxLength={MANUAL_LIMITS.fromName} className={inputClass} {...control("fromName")} />,
        )}
        {field("fromEmail", "Sender email", <input type="email" className={inputClass} {...control("fromEmail")} />)}
      </div>
      {field(
        "subject",
        "Subject",
        <input type="text" maxLength={MANUAL_LIMITS.subject} className={inputClass} {...control("subject")} />,
      )}
      {field(
        "body",
        "Message",
        <textarea
          rows={8}
          maxLength={MANUAL_LIMITS.body}
          className={`${fieldClass} resize-y py-2.5 font-serif text-base leading-relaxed`}
          {...control("body")}
        />,
      )}
      {state.status === "error" && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2.5 pt-1.5">
        <button type="button" onClick={close} className={secondary}>
          Cancel
        </button>
        <button
          type="submit"
          aria-disabled={pending}
          // A second submission would be queued and create the ticket twice.
          onClick={(event) => {
            if (pending) event.preventDefault();
          }}
          className={`${primary} aria-disabled:cursor-progress aria-disabled:opacity-70`}
        >
          {pending ? "Creating…" : "Create ticket"}
        </button>
      </div>
    </form>
  );
}

/** "New ticket": a manual ticket, classified and routed like an imported email. */
export function NewTicketDialog({ categories }: { categories: CategoryOption[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  // A new key after each closing: the next opening starts from an empty form.
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <button ref={openerRef} type="button" onClick={() => dialogRef.current?.showModal()} className={`${primary} gap-2`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        New ticket
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="new-ticket-title"
        onClose={() => {
          setFormKey((key) => key + 1);
          openerRef.current?.focus();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(640px,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-field bg-paper p-5 text-ink backdrop:bg-ink/40 sm:p-7"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h2 id="new-ticket-title" className="text-[26px] leading-tight font-extrabold tracking-tight">
              New ticket
            </h2>
            <p className="text-[15px] leading-normal text-muted">
              It goes through the classifier like any email and lands on its owner&apos;s board.
            </p>
          </div>
          <TicketForm key={formKey} categories={categories} close={() => dialogRef.current?.close()} />
        </div>
      </dialog>
    </>
  );
}
