import { signOut } from "@/app/auth-actions";
import type { CurrentProfile } from "@/lib/auth";

export function Wordmark({ size = "md" }: { size?: "md" | "sm" }) {
  const box = size === "md" ? "size-9 rounded-lg" : "size-8 rounded-[7px]";
  return (
    <div className="flex items-center gap-3">
      <div className={`grid place-items-center bg-ink ${box}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FBFBF8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 7l9 6 9-6" />
          <rect x="3" y="5" width="18" height="14" rx="2" />
        </svg>
      </div>
      {size === "md" ? (
        <div className="flex flex-col leading-tight">
          <span className="text-lg font-extrabold tracking-tight">Nomadia</span>
          <span className="text-sm text-muted">Support desk</span>
        </div>
      ) : (
        <div className="flex items-baseline gap-3">
          <span className="text-[17px] font-extrabold">Nomadia</span>
          <span className="text-[15px] text-muted">Support desk</span>
        </div>
      )}
    </div>
  );
}

export function AppHeader({ profile }: { profile: CurrentProfile }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule bg-paper px-4 py-3.5 sm:px-10">
      <Wordmark size="sm" />
      <div className="flex items-center gap-4">
        <div className="flex flex-col items-end leading-tight">
          <span className="text-[15px] font-bold">{profile.fullName}</span>
          <span className="text-[13px] text-muted">{profile.role === "admin" ? "Admin" : "Owner"}</span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="h-10 cursor-pointer rounded-md border border-field bg-white px-3.5 text-[15px] font-semibold hover:border-ink"
          >
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
