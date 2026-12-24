"use client";

import React, { Suspense } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import ReturnScreen from "@/components/pos/returns/ReturnScreen";

export default function NewReturnPage() {
  return (
    <PermissionGuard permission="pos.return">
      <PageBreadcrumb pageTitle="New return" />
      {/* useSearchParams (?bill=<id>) needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <ReturnScreen />
      </Suspense>
    </PermissionGuard>
  );
}
