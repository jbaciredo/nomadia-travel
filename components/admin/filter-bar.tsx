"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { adminHref, NO_VALUE, type AdminFilters } from "@/lib/tickets/admin-filters";
import type { CategoryOption, OwnerOption } from "@/lib/tickets/admin-rows";
import { STATUS_LABELS, TICKET_STATUSES } from "@/lib/tickets/status";

type Props = {
  filters: AdminFilters;
  categories: CategoryOption[];
  owners: OwnerOption[];
  shown: number;
  total: number;
};

type Option = { value: string; label: string };

function Filter({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-[1_1_180px] flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full min-w-0 rounded-md border border-field bg-white px-2.5 text-[15px]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The filters live in the URL: choosing one navigates, and the server filters the list. */
export function FilterBar({ filters, categories, owners, shown, total }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The props change only when the new page arrives: until then, the chosen values show and the next choice adds to them.
  const [chosen, setChosen] = useOptimistic(filters);

  function change(key: keyof AdminFilters, value: string) {
    const next = { ...chosen, [key]: value || null };
    startTransition(() => {
      setChosen(next);
      router.push(adminHref(next), { scroll: false });
    });
  }

  return (
    <div aria-busy={pending} className="flex flex-wrap items-end gap-3.5 border-b border-rule-soft px-5 py-4.5">
      <Filter
        id="filter-status"
        label="Status"
        value={chosen.status ?? ""}
        onChange={(value) => change("status", value)}
        options={[
          { value: "", label: "All statuses" },
          ...TICKET_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
        ]}
      />
      <Filter
        id="filter-category"
        label="Category"
        value={chosen.category ?? ""}
        onChange={(value) => change("category", value)}
        options={[
          { value: "", label: "All categories" },
          ...categories.map((category) => ({ value: category.slug, label: category.name })),
          { value: NO_VALUE, label: "No category" },
        ]}
      />
      <Filter
        id="filter-owner"
        label="Owner"
        value={chosen.owner ?? ""}
        onChange={(value) => change("owner", value)}
        options={[
          { value: "", label: "All owners" },
          ...owners.map((owner) => ({ value: owner.id, label: owner.name })),
          { value: NO_VALUE, label: "Unassigned" },
        ]}
      />
      <p aria-live="polite" className="mb-3 ml-auto text-sm text-muted tabular-nums">
        Showing {shown} of {total}
      </p>
    </div>
  );
}
