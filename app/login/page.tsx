import type { Metadata } from "next";

import { Wordmark } from "@/components/app-header";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · Nomadia support desk" };

// Explainer copy for the public page. Owners are not shown: the category → owner mapping lives in the database.
const routes = [
  {
    name: "Bookings and changes",
    summary: "Dates, names, board, cancellations before the trip",
    bar: "bg-bookings",
    tint: "bg-bookings-tint",
    ink: "text-bookings-ink",
  },
  {
    name: "Billing and payments",
    summary: "Invoices, charges, refunds, commissions, credit",
    bar: "bg-billing",
    tint: "bg-billing-tint",
    ink: "text-billing-ink",
  },
  {
    name: "On-site incidents",
    summary: "Supplier failures during or after the stay",
    bar: "bg-on-site",
    tint: "bg-on-site-tint",
    ink: "text-on-site-ink",
  },
  {
    name: "Access and tech support",
    summary: "Portal access, users, API errors, integrations",
    bar: "bg-tech",
    tint: "bg-tech-tint",
    ink: "text-tech-ink",
  },
] as const;

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-wrap">
      <section className="flex min-w-0 flex-[1_1_440px] flex-col justify-between gap-12 border-r border-rule bg-paper px-6 py-12 sm:px-12 lg:px-[72px]">
        <Wordmark />
        <LoginForm />
        <span aria-hidden="true" />
      </section>

      <section className="@container flex min-w-0 flex-[999_1_560px] flex-col justify-center gap-9 px-6 py-12 sm:px-12 lg:px-24">
        <div className="flex max-w-[560px] flex-col gap-2.5">
          <h2 className="text-[26px] leading-tight font-extrabold tracking-tight">How a ticket finds its owner</h2>
          <p className="text-[17px] leading-relaxed text-ink-soft">
            Every email that reaches the support inbox is read by the classifier and routed to the team that has to
            act first to unblock the agency.
          </p>
        </div>

        <div className="flex max-w-[760px] flex-col items-start @2xl:flex-row @2xl:items-center">
          <div className="flex shrink-0 flex-col gap-1 rounded-lg border border-field bg-paper px-4.5 py-4">
            <span className="text-base font-bold">Support inbox</span>
            <span className="text-sm text-muted">Emails and manual tickets</span>
          </div>
          <div
            aria-hidden="true"
            className="ml-8 h-6 w-0 shrink-0 border-l-2 border-ink @2xl:ml-0 @2xl:h-0 @2xl:w-10 @2xl:border-t-2 @2xl:border-l-0"
          />
          <ul className="ml-8 flex w-[calc(100%-2rem)] flex-col gap-3.5 border-l-2 border-ink py-1 @2xl:ml-0 @2xl:w-auto @2xl:flex-auto">
            {routes.map((route) => (
              <li key={route.name} className="flex items-center">
                <span aria-hidden="true" className={`h-0.5 w-7 shrink-0 ${route.bar}`} />
                <div className={`flex flex-auto items-center gap-3.5 rounded-lg px-4 py-3 ${route.tint}`}>
                  <span aria-hidden="true" className={`h-9 w-2.5 shrink-0 rounded-sm ${route.bar}`} />
                  <span className="flex flex-col gap-0.5">
                    <span className={`text-base font-bold ${route.ink}`}>{route.name}</span>
                    <span className="text-sm text-ink-soft">{route.summary}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
