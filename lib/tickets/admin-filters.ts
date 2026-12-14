import type { AdminRow } from "@/lib/tickets/admin-rows";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";

/** The URL value for "No category" and "Unassigned". */
export const NO_VALUE = "none";

/** `null` means "all"; category is a slug and owner a profile id, or either is "none". */
export type AdminFilters = { status: TicketStatus | null; category: string | null; owner: string | null };

/** Unknown values are dropped: the parameters are only compared with known lists, never put in a query. */
export function parseFilters(
  params: Record<string, string | string[] | undefined>,
  valid: { categorySlugs: string[]; ownerIds: string[] },
): AdminFilters {
  const first = (key: string) => [params[key]].flat()[0];
  const known = (value: string | undefined, values: string[]) =>
    value !== undefined && (value === NO_VALUE || values.includes(value)) ? value : null;
  const status = first("status");

  return {
    status: isTicketStatus(status) ? status : null,
    category: known(first("category"), valid.categorySlugs),
    owner: known(first("owner"), valid.ownerIds),
  };
}

export function filterRows(rows: AdminRow[], { status, category, owner }: AdminFilters): AdminRow[] {
  const matches = (filter: string | null, value: string | null) =>
    filter === null || (filter === NO_VALUE ? value === null : value === filter);

  return rows.filter(
    (row) => matches(status, row.status) && matches(category, row.categorySlug) && matches(owner, row.ownerId),
  );
}

export function adminHref({ status, category, owner }: AdminFilters): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  if (owner) params.set("owner", owner);
  const query = params.toString();
  return query ? `/admin?${query}` : "/admin";
}

export function hasFilters({ status, category, owner }: AdminFilters): boolean {
  return [status, category, owner].some((value) => value !== null);
}
