import SignOutButton from "./SignOutButton";
import { formatDate } from "@/lib/format";

export default function Topbar({ userEmail }: { userEmail: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface/95 px-4 backdrop-blur lg:px-6">
      <div className="flex items-center gap-2 text-sm text-text-muted">
        <span className="hidden sm:inline">{formatDate(new Date())}</span>
        <span className="rounded border border-warning/30 bg-warning-muted px-2 py-0.5 text-[11px] font-medium text-warning">
          Mock data — Phase 1
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-text-secondary sm:inline">{userEmail}</span>
        <SignOutButton />
      </div>
    </header>
  );
}
