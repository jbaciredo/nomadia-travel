import Link from "next/link";

export default function TicketNotFound() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">Ticket not found</h1>
      <p className="text-base text-muted">It does not exist or is not assigned to you.</p>
      <Link href="/" className="text-[15px] font-semibold underline">
        Back to your tickets
      </Link>
    </div>
  );
}
