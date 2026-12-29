import Link from "next/link";
import { Award } from "lucide-react";
import type { Role } from "@/lib/permissions";
import { SidebarNav } from "./sidebar-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";

export function AppShell({
  roles,
  email,
  children,
}: {
  roles: Role[];
  email?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <aside className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-4">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Award className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-semibold tracking-tight">
              Royal Business Award
            </p>
            <p className="text-[11px] text-muted-foreground">Operations Console</p>
          </div>
        </Link>

        <SidebarNav roles={roles} />

        <div className="mt-auto space-y-2 border-t pt-4 px-2">
          {email ? <p className="truncate text-xs text-muted-foreground">{email}</p> : null}
          <SignOutButton />
        </div>
      </aside>

      <main className="flex-1 overflow-x-auto p-6 lg:p-8">{children}</main>
    </div>
  );
}
