import { AppHeader } from "@/components/app-header";
import { requireProfile } from "@/lib/auth";

// Gating reads the session cookies before anything renders: this layout blocks instead of prerendering.
export const instant = false;

export default async function TicketsLayout({ children }: LayoutProps<"/tickets">) {
  const profile = await requireProfile();
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader profile={profile} />
      <main className="mx-auto flex w-full max-w-[1240px] flex-auto flex-col gap-5 px-4 pt-6 pb-14 sm:px-10">
        {children}
      </main>
    </div>
  );
}
