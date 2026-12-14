/** Class names of a category's colours. Presentation only: who owns a category is stored in the database. */
export type CategoryStyle = { bar: string; ink: string; tint: string };

// Full class names, so Tailwind finds them.
const styles = new Map<string, CategoryStyle>([
  ["bookings", { bar: "bg-bookings", ink: "text-bookings-ink", tint: "bg-bookings-tint" }],
  ["billing", { bar: "bg-billing", ink: "text-billing-ink", tint: "bg-billing-tint" }],
  ["on_site_incidents", { bar: "bg-on-site", ink: "text-on-site-ink", tint: "bg-on-site-tint" }],
  ["tech_support", { bar: "bg-tech", ink: "text-tech-ink", tint: "bg-tech-tint" }],
]);

const fallback: CategoryStyle = { bar: "bg-muted", ink: "text-ink", tint: "bg-rule-soft" };

export function categoryStyle(slug: string): CategoryStyle {
  return styles.get(slug) ?? fallback;
}
