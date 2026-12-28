"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePermissions } from "@/context/AuthContext";
import { SETTINGS_GROUPS, SETTINGS_PATHS } from "@/utils/constants/navigation";

/**
 * Puts the grouped settings list beside the store settings pages. Admin Access has its own menu
 * entry and no list. Without `settings.view` the page's PermissionGuard shows "Access denied".
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { can } = usePermissions();

  if (!SETTINGS_PATHS.includes(pathname) || !can("settings.view")) return <>{children}</>;

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <nav
        aria-label="Settings"
        className="shrink-0 overflow-x-auto rounded-xl border border-gray-200 bg-white p-2 lg:sticky lg:top-5 lg:w-48 dark:border-gray-800 dark:bg-white/[0.03]"
      >
        <div className="flex gap-4 lg:flex-col">
          {SETTINGS_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-2 pb-1 text-xs font-medium uppercase text-gray-400">{group.title}</p>
              <ul className="flex gap-1 lg:flex-col">
                {group.items.map((item) => {
                  const active = item.path === pathname;
                  return (
                    <li key={item.path}>
                      <Link
                        href={item.path}
                        aria-current={active ? "page" : undefined}
                        className={`menu-dropdown-item whitespace-nowrap ${
                          active ? "menu-dropdown-item-active" : "menu-dropdown-item-inactive"
                        }`}
                      >
                        {item.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
