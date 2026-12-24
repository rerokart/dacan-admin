"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import InvoiceSettingsForm from "@/components/settings/invoice/InvoiceSettingsForm";

export default function InvoiceSettingsPage() {
  return (
    <PermissionGuard permission="settings.view">
      <div>
        <PageBreadcrumb pageTitle="Invoice settings" />
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <InvoiceSettingsForm />
        </div>
      </div>
    </PermissionGuard>
  );
}
