import { categoryStyle } from "@/lib/tickets/category-style";
import type { SlipView } from "@/lib/tickets/slip";

function Confidence({ pct }: { pct: number }) {
  const filled = Math.round(pct / 10);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted">Model confidence</span>
        <span className="text-[22px] font-extrabold tabular-nums">{pct}%</span>
      </div>
      <div role="img" aria-label={`${pct} percent`} className="grid grid-cols-10 gap-[3px]">
        {Array.from({ length: 10 }, (_, index) => (
          <span
            key={index}
            data-filled={index < filled}
            className={`h-2.5 rounded-sm ${index < filled ? "bg-ink" : "bg-[#D5D9D1]"}`}
          />
        ))}
      </div>
    </div>
  );
}

function Reason({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-muted">Why</span>
      <p className="text-base leading-normal">{text}</p>
    </div>
  );
}

function Suggestion({ name }: { name: string }) {
  return (
    <div className="flex justify-between gap-3 border-t border-rule-soft pt-3 text-sm">
      <span className="text-muted">Model suggested</span>
      <span className="text-right font-semibold">{name}</span>
    </div>
  );
}

const body = "flex flex-col gap-4 px-5 pt-4.5 pb-5.5";

/** The classifier's result, as a slip attached to the letter. */
export function RoutingSlip({ view }: { view: SlipView }) {
  const unassigned = view.kind !== "routed";

  return (
    <section
      aria-label="Routing slip"
      className={`-rotate-[0.6deg] overflow-hidden rounded-[10px] bg-paper ${
        unassigned ? "border-2 border-dashed border-field" : "border border-[#B9BFB5]"
      }`}
    >
      {view.kind === "routed" && (
        <>
          <div className={`px-5 py-3.5 text-white ${categoryStyle(view.categorySlug).bar}`}>
            <h2 className="text-[15px] font-bold">Routing slip</h2>
          </div>
          <div className="flex flex-col gap-1 px-5 pt-4.5 pb-5">
            <span className="text-sm text-muted">Routed to</span>
            <span className={`text-[26px] leading-tight font-extrabold ${categoryStyle(view.categorySlug).ink}`}>
              {view.categoryName}
            </span>
            <span className="text-base font-semibold">{view.ownerName ?? "No owner"}</span>
          </div>
          <div className="mx-3.5 border-t-2 border-dashed border-[#B9BFB5]" />
          <div className={body}>
            {view.confidencePct !== null && <Confidence pct={view.confidencePct} />}
            {view.reason !== null && <Reason text={view.reason} />}
            {view.suggestedName !== null && <Suggestion name={view.suggestedName} />}
          </div>
        </>
      )}

      {view.kind === "pending_review" && (
        <>
          <div className="border-b-2 border-dashed border-field px-5 py-3.5">
            <h2 className="text-[15px] font-bold">Pending review — not assigned</h2>
          </div>
          <div className={body}>
            <Confidence pct={view.confidencePct} />
            <Reason text={view.reason} />
            <Suggestion name={view.suggestedName} />
          </div>
        </>
      )}

      {view.kind === "unclassified" && (
        <>
          <div className="border-b-2 border-dashed border-field px-5 py-3.5">
            <h2 className="text-[15px] font-bold">Unclassified</h2>
          </div>
          <div className={body}>
            <p className="text-base">The classifier could not process this email.</p>
            {view.error && <p className="text-sm [overflow-wrap:anywhere] text-muted">Last error: {view.error}</p>}
          </div>
        </>
      )}
    </section>
  );
}
