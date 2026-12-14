"use client";

import { useState, useTransition } from "react";

import { updateTicketCategory } from "@/app/tickets/actions";

type Props = {
  ticketId: string;
  current: string | null;
  categories: { slug: string; name: string }[];
  suggestedSlug: string | null;
};

const NOT_SAVED = "The category could not be saved.";

/** The admin's correction of the category. Saving is explicit: it moves the ticket to another owner. */
export function CategoryControl({ ticketId, current, categories, suggestedSlug }: Props) {
  const [choice, setChoice] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // The page brings a new category after a save: the select follows it.
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setChoice(current ?? "");
  }

  function save() {
    if (pending || !choice || choice === current) return;
    setError(null);
    startTransition(async () => {
      let message: string;
      try {
        const result = await updateTicketCategory(ticketId, choice);
        if (result.ok) return;
        message = result.error;
      } catch {
        // The request itself failed: there is no result to read.
        message = NOT_SAVED;
      }
      setChoice(current ?? "");
      setError(message);
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-[10px] border border-rule bg-white px-5 py-4.5">
      <h2 className="text-base font-bold">Category</h2>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="category-select" className="text-sm font-semibold">
          Change category
        </label>
        <select
          id="category-select"
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
          className="h-11 w-full min-w-0 rounded-md border border-field bg-white px-2.5 text-[15px]"
        >
          {current === null && (
            <option value="" disabled>
              Choose a category
            </option>
          )}
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.slug === suggestedSlug ? `${category.name} (model suggestion)` : category.name}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        // Not `disabled`, which would drop the keyboard focus while saving.
        aria-disabled={pending}
        onClick={save}
        className="h-11 cursor-pointer self-start rounded-md border border-ink bg-white px-4 text-[15px] font-bold aria-disabled:cursor-progress"
      >
        {pending ? "Saving…" : "Save category"}
      </button>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
