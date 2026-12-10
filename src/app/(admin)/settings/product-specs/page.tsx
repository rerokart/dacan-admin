"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import ProductSpecsSettings from "@/components/settings/product-specs/ProductSpecsSettings";

export default function ProductSpecsSettingsPage() {
  return (
    <PermissionGuard permission="settings.view">
      <div>
        <PageBreadcrumb pageTitle="Product specifications" />
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <ProductSpecsSettings />
        </div>
      </div>
    </PermissionGuard>
  );
}
