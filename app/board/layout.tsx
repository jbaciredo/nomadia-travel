import { AppHeader } from "@/components/app-header";
import { requireProfile } from "@/lib/auth";

// Role gating reads the session cookies before anything renders: this layout blocks instead of prerendering.
export const instant = false;

export default async function BoardLayout({ children }: LayoutProps<"/board">) {
  const profile = await requireProfile("owner");
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader profile={profile} />
      <main className="flex flex-auto flex-col gap-6 px-4 pt-8 pb-12 sm:px-10">{children}</main>
    </div>
  );
}
