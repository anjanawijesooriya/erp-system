import Link from "next/link";
import { signOut } from "@/auth";
import { LockIcon, SettingsIcon, SignOutIcon, UsersIcon } from "./icons";
import { UserMenu } from "./user-menu";
import { BranchSwitcher } from "./branch-switcher";
import { Breadcrumbs } from "./breadcrumbs";
import { MobileNavToggle } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";
import { NotificationBell } from "./notification-bell";

export function Topbar({
  tenantName,
  email,
  avatarUrl,
  branches,
  activeBranchId,
}: {
  tenantName: string;
  email: string;
  avatarUrl: string | null;
  branches: { id: string; name: string; address: string | null; isHeadOffice: boolean }[];
  activeBranchId: string | null;
}) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 print:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <MobileNavToggle />
        {branches.length > 0 && <BranchSwitcher branches={branches} activeBranchId={activeBranchId} />}
        <Breadcrumbs />
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <NotificationBell />
        <ThemeToggle />
        <span className="h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
        <UserMenu tenantName={tenantName} email={email} avatarUrl={avatarUrl}>
          <Link
            href="/profile"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <UsersIcon className="h-4 w-4" />
            My Profile
          </Link>
          <Link
            href="/settings/password"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <LockIcon className="h-4 w-4" />
            Change Password
          </Link>
          <Link
            href="/settings"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <SettingsIcon className="h-4 w-4" />
            Settings
          </Link>
          <div className="my-1 border-t border-slate-100" />
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-rose-600"
            >
              <SignOutIcon className="h-4 w-4" />
              Sign out
            </button>
          </form>
        </UserMenu>
      </div>
    </header>
  );
}
