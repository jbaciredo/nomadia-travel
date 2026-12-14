import { AppHeader } from "@/components/app-header";
import { requireProfile } from "@/lib/auth";

// Role gating reads the session cookies before anything renders: this layout blocks instead of prerendering.
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const profile = await requireProfile("admin");
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader profile={profile} />
      <main className="mx-auto flex w-full max-w-[1320px] flex-auto flex-col gap-7 px-4 pt-8 pb-14 sm:px-10">
        {children}
      </main>
    </div>
  );
}
