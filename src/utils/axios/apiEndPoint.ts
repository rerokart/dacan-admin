export const API_ROUTES = {
  // Auth
  AUTH: {
    LOGIN: "auth/login",
    LOGOUT: "auth/logout",
    LOGOUT_ALL: "auth/logout-all",
    ME: "auth/me",
    SESSIONS: "auth/sessions",
    SESSION: (id: string | number) => `auth/sessions/${id}`,
    FORGOT_PASSWORD: "auth/forgot-password",
    VERIFY_OTP: "auth/verify-otp",
    RESET_PASSWORD: "auth/reset-password",
    CHANGE_PASSWORD: "auth/change-password",
    INVITATION: (token: string) => `auth/invitations/${token}`,
    ACCEPT_INVITATION: "auth/invitations/accept",
  },

  // Admins (admin user management)
  ADMINS: {
    LIST: "admins",
    GET: (id: string | number) => `admins/${id}`,
    INVITE: "admins/invite",
    RESEND: (id: string | number) => `admins/${id}/resend-invite`,
    REVOKE_INVITE: (id: string | number) => `admins/${id}/invite`,
    UPDATE: (id: string | number) => `admins/${id}`,
    SUSPEND: (id: string | number) => `admins/${id}/suspend`,
    REACTIVATE: (id: string | number) => `admins/${id}/reactivate`,
    ARCHIVE: (id: string | number) => `admins/${id}/archive`,
    REVOKE_SESSIONS: (id: string | number) => `admins/${id}/sessions`,
  },

  // Roles & permissions
  ROLES: {
    LIST: "roles",
    PERMISSIONS: "permissions",
    UPDATE_PERMISSIONS: (id: string | number) => `roles/${id}/permissions`,
  },

  // Audit log & login history
  AUDIT: {
    LIST: "audit-log",
    EXPORT: "audit-log/export",
    VERIFY: "audit-log/verify",
    LOGIN_HISTORY: "login-history",
  },

  // Categories
  CATEGORIES: {
    LIST: "categories",
    CREATE: "categories",
    GET: (id: string | number) => `categories/${id}`,
    UPDATE: (id: string | number) => `categories/${id}`,
    DELETE: (id: string | number) => `categories/${id}`,
    PRODUCTS: (id: string | number) => `categories/${id}/products`,
    ARCHIVE: (id: string | number) => `categories/${id}/archive`,
    RESTORE: (id: string | number) => `categories/${id}/restore`,
  },

  // Products
  PRODUCTS: {
    LIST: "products",
    CREATE: "products",
    GET: (id: string | number) => `products/${id}`,
    UPDATE: (id: string | number) => `products/${id}`,
    DELETE: (id: string | number) => `products/${id}`,
    SEARCH: "products/search",
    FEATURED: "products/featured",
    LATEST: "products/latest",
    VARIANTS: (id: string | number) => `products/${id}/variants`,
    VARIANT: (productId: string | number, variantId: string | number) =>
      `products/${productId}/variants/${variantId}`,
    UPLOAD_IMAGE: "products/upload-image",
    IMAGES: (id: string | number) => `products/${id}/images`,
    IMAGE: (productId: string | number, imageId: string | number) =>
      `products/${productId}/images/${imageId}`,
    REVIEWS: (id: string | number) => `products/${id}/reviews`,
    ARCHIVE: (id: string | number) => `products/${id}/archive`,
    RESTORE: (id: string | number) => `products/${id}/restore`,
    OPTIONS: (id: string | number) => `products/${id}/options`,
    GENERATE_VARIANTS: (id: string | number) => `products/${id}/variants/generate`,
    IMAGES_REORDER: (id: string | number) => `products/${id}/images/reorder`,
    PRICE_HISTORY: (id: string | number) => `products/${id}/price-history`,
  },

  // Brands
  // Hardware specification fields and their pick lists (Phase 16)
  SPEC_FIELDS: {
    LIST: "spec-fields",
    CREATE: "spec-fields",
    /** PUT / DELETE one custom field */
    FIELD: (fieldKey: string) => `spec-fields/${fieldKey}`,
    FIELDS_ORDER: "spec-fields/order",
    GROUP_RENAME: "spec-fields/groups/rename",
    ADD_VALUE: (fieldKey: string) => `spec-fields/${fieldKey}/values`,
    VALUE: (id: string) => `spec-fields/values/${id}`,
    ORDER: (fieldKey: string) => `spec-fields/${fieldKey}/values/order`,
  },

  BRANDS: {
    LIST: "brands",
    CREATE: "brands",
    GET: (id: string | number) => `brands/${id}`,
    UPDATE: (id: string | number) => `brands/${id}`,
    DELETE: (id: string | number) => `brands/${id}`,
    UPLOAD_LOGO: "brands/upload-logo",
  },

  // Orders
  ORDERS: {
    LIST: "orders",
    CREATE: "orders",
    GET: (id: string | number) => `orders/${id}`,
    UPDATE: (id: string | number) => `orders/${id}`,
    DELETE: (id: string | number) => `orders/${id}`,
    UPDATE_STATUS: (id: string | number) => `orders/${id}/status`,
    UPDATE_PAYMENT: (id: string | number) => `orders/${id}/payment`,
    INVOICE: (id: string | number) => `orders/${id}/invoice`,
  },

  // Users
  USERS: {
    LIST: "users",
    GET: (id: string | number) => `users/${id}`,
    UPDATE: (id: string | number) => `users/${id}`,
    BLOCK: (id: string | number) => `users/${id}/block`,
    PROFILE: "users/profile",
  },

  // Dashboard
  DASHBOARD: {
    // STATS / RECENT_ORDERS / ORDERS_BY_STATUS are all served by one call.
    STATS: "analytics/dashboard",
    RECENT_ORDERS: "analytics/dashboard",
    SALES_CHART: "analytics/sales",
    ORDERS_BY_STATUS: "analytics/dashboard",
    LOW_STOCK: "dashboard/low-stock",
  },

  // Coupons
  COUPONS: {
    LIST: "coupons",
    CREATE: "coupons",
    GET: (id: string | number) => `coupons/${id}`,
    UPDATE: (id: string | number) => `coupons/${id}`,
    DELETE: (id: string | number) => `coupons/${id}`,
    VALIDATE: "coupons/validate",
  },

  // Inventory
  INVENTORY: {
    OVERVIEW: "inventory/overview",
    STOCK_LEVELS: "inventory",
    CORRECTIONS: "inventory/corrections",
    MOVEMENTS: "inventory/movements",
    ARRIVALS: "inventory/arrivals",
    EXPIRING: "inventory/expiring",
    REPORTS: "inventory/reports",
    REPORT_FILE: (key: string) => `inventory/reports/${key}.xlsx`,
    SETTINGS_INVENTORY: "settings/inventory",
  },

  // Reviews
  REVIEWS: {
    LIST: "reviews",
    CREATE: "reviews/add",
    GET: (id: string | number) => `reviews/${id}`,
    UPDATE: (id: string | number) => `reviews/${id}`,
    DELETE: (id: string | number) => `reviews/${id}`,
    APPROVE: (id: string | number) => `reviews/${id}/approve`,
    REJECT: (id: string | number) => `reviews/${id}/reject`,
    IMAGES: (id: string | number) => `reviews/${id}/images`,
  },

  // Analytics
  ANALYTICS: {
    DASHBOARD: "analytics/dashboard",
    SALES: "analytics/sales",
  },

  // POS reports (analytics.view): counter (POS) sales only, India days
  POS_REPORTS: {
    /** GET: daily sales by payment method as JSON; date_from, date_to (YYYY-MM-DD) */
    DAILY_SALES: "reports/pos/daily-sales",
    /** GET: one report as .xlsx (daily-sales, returns, cancelled-bills); both dates required */
    FILE: (key: string) => `reports/pos/${encodeURIComponent(key)}.xlsx`,
  },

  // POS
  POS: {
    PRODUCTS: "pos/products",
    CUSTOMERS: "pos/customers",
    CREATE_CUSTOMER: "pos/customers",
    CREATE_ORDER: "pos/orders/offline",
    QUOTE: "pos/quote",
    /** GET: the Sales list (pos.view); India-day dates, q, status, payment_method, page, limit */
    BILLS: "pos/bills",
    /** GET: one counter bill, the Bill shape (pos.view) */
    BILL: (id: string) => `pos/bills/${encodeURIComponent(id)}`,
    /** GET: the bill's A4 PDF as a download (pos.view) */
    BILL_PDF: (id: string) => `pos/bills/${encodeURIComponent(id)}/pdf`,
    /** POST { reason }: same-day cancel (pos.cancel) */
    BILL_CANCEL: (id: string) => `pos/bills/${encodeURIComponent(id)}/cancel`,
    /** POST { email }: the bill's A4 PDF by email (pos.create, 10 a minute) */
    BILL_EMAIL: (id: string) => `pos/bills/${encodeURIComponent(id)}/email`,
    /** POST: what a return would credit, before saving (pos.return; not audited) */
    RETURN_QUOTE: "pos/returns/quote",
    /**
     * POST: save a return with its credit note (pos.return; a late return also needs settings.edit).
     * GET: the Returns list (pos.view); India-day dates, q, page, limit, as the Sales list.
     */
    RETURNS: "pos/returns",
    /** GET: one credit note for a reprint (pos.view) */
    RETURN: (id: string) => `pos/returns/${encodeURIComponent(id)}`,
    /** GET: the credit note's A4 PDF as a download (pos.view) */
    RETURN_PDF: (id: string) => `pos/returns/${encodeURIComponent(id)}/pdf`,
  },

  // Banners
  BANNERS: {
    LIST: "banners",
    CREATE: "banners",
    GET: (id: string | number) => `banners/${id}`,
    UPDATE: (id: string | number) => `banners/${id}`,
    DELETE: (id: string | number) => `banners/${id}`,
    REORDER: "banners/reorder",
  },

  // Tax settings (GST, rates, HSN)
  SETTINGS: {
    TAX: "settings/tax",
    GST_RATES: "settings/gst-rates",
    GST_RATE: (id: string | number) => `settings/gst-rates/${id}`,
    HSN_CODES: "settings/hsn-codes",
    HSN_CODE: (code: string) => `settings/hsn-codes/${encodeURIComponent(code)}`,
    INVOICE: "settings/invoice",
    RETURNS: "settings/returns",
  },

  // Wishlists
  WISHLISTS: {
    LIST: "wishlists",
  },

  // Payments
  PAYMENTS: {
    CREATE_ORDER: "payments/create-order",
    VERIFY: "payments/verify",
    COD: "payments/cod",
  },
} as const;
