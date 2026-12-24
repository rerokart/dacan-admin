"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import ReturnSettingsForm from "@/components/settings/returns/ReturnSettingsForm";

export default function ReturnSettingsPage() {
  return (
    <PermissionGuard permission="settings.view">
      <div>
        <PageBreadcrumb pageTitle="Return settings" />
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <ReturnSettingsForm />
        </div>
      </div>
    </PermissionGuard>
  );
}
