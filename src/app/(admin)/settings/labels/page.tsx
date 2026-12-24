"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import LabelSettingsForm from "@/components/settings/labels/LabelSettingsForm";

export default function LabelSettingsPage() {
  return (
    <PermissionGuard permission="settings.view">
      <div>
        <PageBreadcrumb pageTitle="Label settings" />
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <LabelSettingsForm />
        </div>
      </div>
    </PermissionGuard>
  );
}
