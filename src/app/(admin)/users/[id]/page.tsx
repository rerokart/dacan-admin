"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Badge from "@/components/ui/badge/Badge";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Can from "@/components/auth/Can";
import { useUser, useToggleUserBlock } from "@/hooks/useUsers";
import { ORDER_STATUS_COLORS, PAYMENT_STATUS_COLORS } from "@/services/order.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { formatIndiaDateTime } from "@/utils/indiaTime";

type BadgeColor = "success" | "warning" | "error" | "info" | "primary";

const titleCase = (text: string) =>
  (text ?? "").replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());

const memberSince = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

// Customer details: info card, order totals and the last 5 orders (client spec "User details").
function UserDetailPageContent() {
  const params = useParams();
  const userId = params.id as string;
  const { data: user, isLoading, error } = useUser(userId);
  const { mutate: toggleBlock, isPending: isToggling } = useToggleUserBlock();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="py-12 text-center text-red-500">
        Failed to load the customer. Please try again.{" "}
        <Link href="/users" className="text-brand-500 hover:underline">
          Back to Users
        </Link>
      </div>
    );
  }

  const stats = user.statistics;
  const orders = user.recent_orders ?? [];

  return (
    <div>
      <PageBreadcrumb pageTitle={user.full_name} />

      <div className="space-y-4">
        {/* Info card */}
        <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100">
              {user.profile_image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.profile_image} alt={user.full_name} className="h-full w-full object-cover" />
              ) : (
                <span className="text-xl font-medium text-brand-600">
                  {user.full_name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{user.full_name}</h2>
                <Badge variant="light" color={user.is_active ? "success" : "error"}>
                  {user.is_active ? "Active" : "Blocked"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{user.email}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">{user.mobile}</p>
              <p className="mt-1 text-sm text-gray-500">Member since {memberSince(user.created_at)}</p>
            </div>
          </div>
          <Can permission="customers.manage">
            <button
              type="button"
              onClick={() => toggleBlock({ id: user.id, isActive: user.is_active })}
              disabled={isToggling}
              className={`rounded-lg border min-h-8 px-3 py-1 text-sm font-medium disabled:opacity-50 ${
                user.is_active
                  ? "border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20"
                  : "border-green-300 text-green-600 hover:bg-green-50 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-900/20"
              }`}
            >
              {user.is_active ? "Block customer" : "Unblock customer"}
            </button>
          </Can>
        </div>

        {/* Totals */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Orders" value={String(stats?.total_orders ?? 0)} />
          <Stat label="Total spent" value={formatCurrency(stats?.total_spent ?? 0)} />
          <Stat label="Delivered" value={String(stats?.completed_orders ?? 0)} />
          <Stat label="Cancelled" value={String(stats?.cancelled_orders ?? 0)} />
        </div>

        {/* Recent orders */}
        <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="border-b border-gray-200 px-4 py-3 dark:border-gray-800">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Recent orders</h3>
            <p className="text-sm text-gray-500">The last 5, online orders and counter bills</p>
          </div>
          {orders.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-gray-500">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500 dark:border-gray-800 dark:text-gray-400">
                    <th className="px-4 py-2.5 font-medium">Order</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Payment</th>
                    <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="border-b border-gray-100 last:border-0 dark:border-gray-800">
                      <td className="px-4 py-2.5">
                        <Link href={`/orders/${order.id}`} className="font-medium text-brand-500 hover:underline">
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-400">
                        {formatIndiaDateTime(order.created_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="light" color={(ORDER_STATUS_COLORS[order.order_status] ?? "info") as BadgeColor}>
                          {titleCase(order.order_status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="light" color={(PAYMENT_STATUS_COLORS[order.payment_status] ?? "info") as BadgeColor}>
                          {titleCase(order.payment_status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-gray-900 dark:text-white">
                        {formatCurrency(order.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{value}</p>
    </div>
  );
}

export default function UserDetailPage() {
  return (
    <PermissionGuard permission="customers.view">
      <UserDetailPageContent />
    </PermissionGuard>
  );
}
