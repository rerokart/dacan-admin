"use client";

import React from "react";
import Link from "next/link";
import type { MouseEvent } from "react";
import { usePermissions } from "@/context/AuthContext";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { ROUTES } from "@/utils/constants/NavigationRoutes";
import { exitHref } from "./leaveRules";

type CounterTopBarProps = {
  /** The signed-in admin's name ("Billed by …"). */
  adminName: string | null | undefined;
  /** Sales are open (useSalesOnline). */
  online: boolean;
  /** useLeaveGuard's confirmLeave: every link asks it first. */
  confirmLeave: (href: string, event?: MouseEvent<HTMLElement>) => void;
};

const LINK =
  "pos-focus-ring inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-pos-ink-muted transition-colors hover:bg-white/[0.07] hover:text-pos-ink-text";

function Divider() {
  return <span aria-hidden="true" className="h-4 w-px shrink-0 bg-white/15" />;
}

/**
 * The counter's 44 px ink bar: who is billing, whether sales are open, and the ways out.
 * Exit to admin follows the PermissionGuard rule (dashboard with analytics.view or Super Admin, else profile).
 */
export default function CounterTopBar({ adminName, online, confirmLeave }: CounterTopBarProps) {
  const { isSuper, permissions } = usePermissions();
  const exit = exitHref(isSuper, permissions);

  return (
    <header className="flex h-11 shrink-0 items-center gap-3 bg-pos-ink pl-4 pr-2 text-pos-ink-text [--pos-focus:var(--pos-ink-text)]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex shrink-0 items-center gap-2 text-[15px] font-semibold tracking-tight">
          <span aria-hidden="true" className="size-1.5 bg-pos-ink-text" />
          Rerokart POS
        </span>
        <Divider />
        <span className="min-w-0 truncate text-[13px] text-pos-ink-muted" title={adminName ?? undefined}>
          Billed by <span className="font-medium text-pos-ink-text">{adminName || "…"}</span>
        </span>
        <Divider />
        <span className="flex shrink-0 items-center gap-1.5 text-[13px]">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${online ? "bg-success-500 shadow-[0_0_0_3px_rgb(18_183_106/0.18)]" : "bg-error-400"}`}
          />
          {online ? (
            <span className="text-pos-ink-muted">Online</span>
          ) : (
            <span className="font-medium text-error-400">Offline: sales paused</span>
          )}
        </span>
      </div>

      <nav aria-label="Counter" className="ml-auto flex shrink-0 items-center gap-0.5">
        <Link href={ROUTES.POS_SALES} onClick={(e) => confirmLeave(ROUTES.POS_SALES, e)} className={LINK}>
          Sales
        </Link>
        <Link href={ROUTES.POS_RETURNS} onClick={(e) => confirmLeave(ROUTES.POS_RETURNS, e)} className={LINK}>
          Returns
        </Link>
        <ThemeToggleButton
          aria-label="Switch light or dark"
          className="pos-focus-ring flex size-10 items-center justify-center rounded-md text-pos-ink-muted transition-colors hover:bg-white/[0.07] hover:text-pos-ink-text [&_svg]:size-[18px]"
        />
        <Divider />
        <Link href={exit} onClick={(e) => confirmLeave(exit, e)} className={`${LINK} text-pos-ink-text`}>
          Exit to admin
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" className="opacity-70">
            <path d="M3 8h8M8 4.5 11.5 8 8 11.5M13.5 3v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </nav>
    </header>
  );
}
