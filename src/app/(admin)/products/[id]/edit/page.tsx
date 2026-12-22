"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import React, { useState } from "react";
import { useParams } from "next/navigation";
import { useProduct, useRestoreProduct } from "@/hooks/useProducts";
import ProductForm from "@/components/products/ProductForm";
import OptionsEditor from "@/components/products/OptionsEditor";
import VariantGrid from "@/components/products/VariantGrid";
import ImageManager from "@/components/products/ImageManager";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Can from "@/components/auth/Can";
import PrintLabelsModal from "@/components/products/labels/PrintLabelsModal";

const card = "rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]";
const cardTitle = "mb-6 text-lg font-semibold text-gray-800 dark:text-white/90";

function EditProductPageContent() {
  const params = useParams();
  const productId = params.id as string;
  const { data: product, isLoading: loadingProduct } = useProduct(productId);
  const { mutate: restoreProduct, isPending: isRestoring } = useRestoreProduct();
  const [printOpen, setPrintOpen] = useState(false);

  if (loadingProduct) {
    return (
      <div>
        <PageBreadcrumb pageTitle="Edit Product" />
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div>
        <PageBreadcrumb pageTitle="Edit Product" />
        <div className={`${card} p-12 text-center`}>
          <p className="text-red-500">Product not found.</p>
        </div>
      </div>
    );
  }

  // A product without options keeps its price and stock on the default variant (Pricing tab).
  const isSimple = !!product.default_variant_id;
  // The server refuses every write on an archived product, so the page shows it read-only.
  const readOnly = product.status === "archived";
  // Remount the options editor whenever the saved option set changes, so its draft starts fresh.
  const optionsKey = JSON.stringify(
    (product.options ?? []).map((o) => [o.id, o.name, o.field_key ?? null, o.values.map((v) => [v.id, v.value])])
  );

  return (
    <div>
      <PageBreadcrumb pageTitle="Edit Product" />
      <div className="space-y-6">
        {readOnly && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-300">
            <span>This product is archived. Restore it to make changes.</span>
            <Can permission="products.delete">
              <button
                type="button"
                onClick={() => restoreProduct(product.id)}
                disabled={isRestoring}
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {isRestoring ? "Restoring..." : "Restore"}
              </button>
            </Can>
          </div>
        )}
        {/* Labels are printed only for Active products (barcodes exist from creation). */}
        {product.status === "active" && (
          <div className="flex justify-end">
            <Can permission="products.view">
              <button
                type="button"
                onClick={() => setPrintOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print labels
              </button>
            </Can>
          </div>
        )}
        {printOpen && product.status === "active" && (
          <PrintLabelsModal product={product} onClose={() => setPrintOpen(false)} />
        )}
        <div className={card}>
          <h3 className={cardTitle}>Product Information</h3>
          {/* Stays on this page after saving so warnings stay visible. Keyed on the id only:
              the form itself follows a new default variant and archive / restore. */}
          <ProductForm key={product.id} mode="edit" initial={product} onDone={() => undefined} readOnly={readOnly} />
        </div>

        <Can permission="products.edit">
          <div className={card}>
            <h3 className={cardTitle}>Options</h3>
            <OptionsEditor key={optionsKey} product={product} readOnly={readOnly} />
          </div>

          {!isSimple && (
            <div className={card}>
              <h3 className={cardTitle}>Variants</h3>
              <VariantGrid product={product} readOnly={readOnly} />
            </div>
          )}

          <div className={card}>
            <h3 className={cardTitle}>Images</h3>
            <ImageManager product={product} readOnly={readOnly} />
          </div>
        </Can>
      </div>
    </div>
  );
}

export default function EditProductPage() {
  // Both are needed (an array would mean any-of).
  return (
    <PermissionGuard permission="products.view">
      <PermissionGuard permission="products.edit">
        <EditProductPageContent />
      </PermissionGuard>
    </PermissionGuard>
  );
}
