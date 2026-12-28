# dacan-admin — State

_Last updated: 2026-12-24 (dev QA fixes merged into `main` locally; the Lows on `fix/qa-open`)_

## Done
- Next.js 16 + React 19 initialized from admin-dashboard template
- Tailwind CSS v4 configured
- TanStack Query + axios wired for data fetching
- react-hook-form + zod set up for forms
- Dashboard shell + several template pages present
- **Admin Access & RBAC (Phase 1, branch `feature/admin-rbac`, `3e18d45`)**: `AuthContext`/`usePermissions()` fed by `/auth/login` + `/auth/me` (M4 fix — `role` removed from `localStorage`); axios 401→logout / 403→toast+refetch (no logout); new public Forgot-password (3-step) and Accept-invitation pages; Settings → Admin Access screen (Admins / Roles & Permissions / Audit Log / Login History tabs); Profile page Active-sessions list + "Log out all devices"; `<Can>` gating + sidebar filtering + page-level 403 guard wired across every existing screen. Full detail: `docs/api/ADMIN.md`, `.claude/Arch/ARCHITECTURE_AD.md`.

- **Profile page cleanup (branch `feature/admin-profile`, 2026-09-27)**: fake template data removed.
  - The page now has a real header with an Edit name modal, read-only Account details and a Change password card, plus the existing Preferences and Active sessions cards.
  - Needs the backend `feature/admin-profile` branch.

- **Stage A bug sprint (merged into `main` 2026-10-04 @ `c690661`)**: POS posts to `pos/orders/offline` with cash/card/upi, receipt shows variant, amount paid and change, totals rounded to paise (B02); Inventory page and Dashboard low-stock widget wired to the real inventory list/overview and stock `adjustment` (B04, B05, B26); product delete shows the 409 "has orders" message (B08); banner move up/down reorder + link-format hint (B11); Cancel order sends a status update, "Refunded" removed, Cash/Card/UPI payment filters (B13, B16, B15); dashboard demo data replaced by `analytics/dashboard` + `analytics/sales` (B57); `pnpm build` now passes (B29, reviews rating filter typing). Needs backend `fix/stage-a`. Detail: `docs/BUGS.md`, `docs/SEQUENCE.md`.

## In Progress
- **Admin menu and grouped Settings, 2026-12-28 on `main`, NOT pushed.** The lower menu has **Admin** (Admin Access) and **Settings** (one link; Billing: Tax, Invoice, Returns; Products: Specifications, Labels; Stock: Inventory, listed beside each page). Addresses and permissions unchanged. Plan `.claude/plan/2026-12-28-admin-settings-menu.md`. Waiting for the owner to look before pushing.
- **QA Lows, 2026-12-24 on `fix/qa-open` (off `main`, `79862cd` to `225d0e1`). NOT merged, NOT pushed.** (D-1378 to D-1387)
  - EAN-13 digit layout (ISSUE-009), "Added …" note cleared with the bill (010), TextArea text colour (011), no PermissionGuard hydration error (012, QA-C3-09), dashboard counter bills by invoice number (013), Sales / Returns search hints (015), users list total spent with paise (006).
  - **Checks:** tsc 0; lint 7 errors / 9 warnings; `pnpm test` 436/436; build OK; each fix checked in Chrome on the dev backend.
- **Dev QA fixes, 2026-12-24 on `fix/qa-dev`, merged into `main` locally (`94b83a6`), NOT pushed.** (decisions D-1369 to D-1377, `docs/decision/2026-12-24-qa-dev-fixes.md`; QA report `.claude/qa-report/2026-12-24-multi-pos-catalog-dev-qa.md`)
  - **Reports (ISSUE-001):** `utils/salesReport.ts` maps the real `GET /admin/analytics/sales` shape; the page no longer crashes; the template's "Conversion Rate 3.2%" card is gone.
  - **POS search (ISSUE-004):** runs 250 ms after the last key (`useDebouncedValue`, `searchListState`).
  - **Customer details (ISSUE-005):** new `/users/[id]` page (info card, totals, last 5 orders, Block / Unblock); `getUserById` returns the user.
  - **Layout (ISSUE-007):** `min-w-0` on the admin main column, so wide tables scroll in their card.
  - **POS buyer form (ISSUE-008):** two columns on the counter; the right panel scrolls with Charge pinned while the form is open.
  - **Checks:** tsc 0; lint 7 errors / 9 warnings; `pnpm test` 433/433 (11 new); build OK; each fix checked in Chrome against the dev backend.
- **Final pre-merge checks of `feature/pos`, 2026-12-24 (head `5e90c4f`):** `pnpm exec tsc --noEmit` 0 errors; `pnpm lint` 7 errors / 10 warnings (baseline, exit 1 as before); `pnpm test` **422/422**; `pnpm build` OK (50 pages, with `/pos`, `/pos/sales`, `/pos/returns`, `/pos/returns/new`, `/settings/product-specs`). Ready for you to merge into `main` after the backend; not merged, not pushed.
- **Custom specification fields, built 2026-12-24 on `feature/pos` (`44625d4` to `5e90c4f`, plan Tasks 8–11). NOT merged, NOT pushed. Needs the backend `feature/pos` with Phase 19, then QA in a browser.** (decisions D-1177 to D-1195, D-1305 to D-1363)
  - **What changed:**
    - **Data layer:** `specFieldsService` (list with `groups` and `unitFamilies`, create / update / delete / reorder fields, rename group), hooks, `utils/specFields.ts` helpers; no hard-coded field order or groups.
    - **Specifications tab:** custom fields in their groups; a hidden field stays on a product that has it, marked "Hidden in Settings"; checks use each field's label and type.
    - **Options editor:** field select grouped by specification group, custom fields included.
    - **Settings → Product specifications:** "+ Add field" (pick list, number with units, whole number; at most 50), edit (rename, move to group, units), hide / show, Up / Down, delete (a 409 offers "Hide"), rename a custom group. Split into `components/settings/product-specs/` (FieldList, FieldPanel, ValuesPanel, dialogs, `fieldForm.ts`).
  - **Checks:** tsc 0; lint baseline; `pnpm test` 422/422 (35 new); build OK. Review: no Critical or Important. Not run in a browser.
- **Product photos in the Content tab, built 2026-12-24 on `feature/pos-images` (`3261098`, `f1be20c`, `b34f6f6`), merged into `feature/pos` (`ec97567`). NOT merged into `main`, NOT pushed. No backend change.** (decisions D-1364 to D-1368; plan `.claude/plan/2026-12-24-admin-product-photos-content-tab.md`)
  - **What changed:** "Product photos" is the first section of the Content tab on Add and Edit Product. Add Product takes up to 8 cropped photos (`images/draftImages.ts`, `useDraftImages.ts`, `DraftImageList.tsx`: star, reorder, alt text, retry), sent as `images` with Create, which waits for running uploads or failed ones. The Content tab stays mounted so uploads survive a tab switch. The bottom "Images" card on the edit page is gone.
  - **To check in QA:** the plan's "Browser check" (Add with 2 or 3 photos, Create while one uploads; Edit photos first, archived read-only).
- **POS counter screen (Option B), built 2026-12-24 on `feature/pos` (`d64aa22` to `816ff06`, plan Tasks 1–12 and four review fixes). NOT merged, NOT pushed. No backend change; needs the backend `feature/pos` with Phase 18, then the real-Chrome pass and QA.** (decisions D-1176, D-1196 to D-1303; plan `.claude/plan/2026-12-24-admin-pos-counter-screen.md`; design review `.claude/design/2026-12-24-admin-pos-design-review.md`)
  - **What changed:**
    - **Route:** `/pos` moved to the new `(counter)` route group (full screen, no sidebar; `CounterTopBar`, `ShortcutBar`, `useLeaveGuard`, offline strip). `(admin)/pos/layout.tsx` gives Sales and Returns the numeral font and the `pos-*` tokens.
    - **Look:** `pos-*` colour tokens and keyframes in `globals.css`; Barlow Condensed (`src/app/fonts/numeral.ts`) through `MoneyFigure` (the ₹ is drawn in Outfit).
    - **Counter pieces** (`src/components/pos/counter/`): `BillTable` / `BillRow` / `QtyCell` (40 px rows, Amount from the quote, typed whole-unit quantity), `ScanBar` / `SearchDropdown` / `useScanSearch` / `useScanAdd`, `TotalsBlock`, `ChargeButton` (`chargeBlockReason`), `CouponField`, `usePosShortcuts` (`shortcuts.ts`), `useScanCapture` (`scanBurst.ts`, held scans).
    - **Customer:** `pos/customer/CustomerBox.tsx` gained a compact look (F3 focus, Change).
    - **Payment and done:** no corner ×, big total, C / U / K (`payment/paymentKeys.ts`), N / F2.
    - **Quick items:** `src/components/pos/quick/` (12 pins in `rk_pos_quick_items`).
    - **Exchange:** `ExchangePanel` reuses the scan bar, list and bill table. `cart/ProductSearchPanel.tsx`, `CartPanel.tsx` and `CartLine.tsx` are deleted.
    - **Elsewhere:** `posInvalidation.ts` refreshes stock, products, bills, returns, reports and the dashboard after a sale, cancel or return. The quote has `staleTime` 0 and is fetched again after a refused sale. `useIndiaToday` rolls the Sales and Returns lists over at India midnight. The shared `ConfirmDialog` takes the focus, and a danger confirm opens on Cancel.
  - **Checks (2026-12-24, at `816ff06`):** tsc 0; lint **7 errors / 10 warnings** (baseline, none in touched files); `pnpm test` **376/376** (202 before, 174 new in 15 files); `pnpm build` OK (`/pos` once, with `/pos/sales`, `/pos/returns`, `/pos/returns/new`). Each task was checked in headless Chromium only.
  - **To check in QA:** the plan's 22 browser checks in real Chrome (F3 / F6 not taken by Chrome, focus rings, 1366×657 / 1366×768 / 1920×1080 / 1280×633, dark mode, zoom 125%). By hand: a real USB scanner (also into a loose quantity box), an 80 mm printer, a touch monitor.
  - **Deferred minors (final review):**
    - F9 from an uncommitted typed box opens Payment with the old quote.
    - A burst Enter 80 to 100 ms late leaves the code unscanned in the scan box.
    - A second quick tap during a lookup is dropped.
    - Held scans are lost when leaving from the done screen.
    - `focus:outline-none` may remove the 2 px ring.
    - Screen-reader labels leave out the quantity and the variant.
    - The row buttons add 4 tab stops per line.
    - Six reviewer "declined to judge" points.
    - All are listed in the decision file.
- **POS billing, built 2026-12-24 on `feature/pos` (AD Tasks 26–41 and two final review fixes, head `fb512f5`). NOT merged, NOT pushed. Needs the backend `feature/pos` and Phase 18, then QA in a browser.** (decisions D-849 to D-1175)
  - **What changed:**
    - **POS:** the page is split into `components/pos/*` (cart, customer, payment, print, sales, returns). Decimal quantity box for loose units, "No return" on non-returnable lines, buyer details (GSTIN, business name, address, state from the 37-entry list), the ₹50,000 rule, a Payment window (cash with quick notes and change, UPI / card with a "Received" tick and reference), sale key across retries (`saleKey.ts`), no-internet banner (`useSalesOnline.ts`), done screen with Print, Email and New sale.
    - **Print:** 80 mm and A4 bill sheets and the credit note sheet, invoice barcode (Code 128), choice kept in `localStorage` (`rk_pos_print_size`); logout clears only the login data.
    - **New pages:** `/pos/sales` (bill window: reprint, PDF, email, cancel with a reason), `/pos/returns`, `/pos/returns/new` (money back or exchange, Good / Damaged, refund rows, late override), `/settings/invoice`, `/settings/returns`; POS menu group (Billing, Sales, Returns); Reports → POS daily sales and Excel downloads.
    - **Elsewhere:** decimal stock in Inventory, product form, variant window and grid ("Returned damaged" in History); Returnable tick on the Identity tab; orders list and detail for counter bills (invoice number, payments, cancel; "Download invoice" only for counter bills with `pos.view`); roles matrix labels (fixes QA-C3-06); shared `utils/gstin.ts` on the Tax tab.
    - **Final review fixes:** the Return screen no longer stays on "No internet" after a blip or an unanswered save (rechecks every 5 s, `fb512f5`); the printed credit note shows the money given back on an exchange (`43cf61b`).
  - **Checks (2026-12-24):** tsc 0; lint **7 errors / 10 warnings** (under the 7 / 12 baseline, none in touched files); `pnpm test` **202/202** (48 before); `pnpm build` OK. Not run in a browser.
  - **To check in QA:** a real 80 mm printer (margins "None") and A4 from Chrome and Edge, the print choice after logout, split payment by mouse and keyboard, no internet mid-sale, slow 3G double press, decimals, cancel today / yesterday, buyer details, returns and exchange, Store Admin login, reports, QA-C3-04 at 1280×720.
  - **Open:** no deferred minors recorded; the late-return override needs `settings.edit`.
- **Product form changes, built 2026-12-22 on `feature/pos` (off `main`). NOT merged, NOT pushed. Needs the backend `feature/pos` and Phase 17, then QA in a browser.** (decisions D-812 to D-848)
  - **What changed:**
    - **Category picker:** Category and Subcategory dropdowns with "+ Add new…" (`categories.create`) and a hidden-category warning (`product-form/fields/CategoryPicker.tsx`, `CategoryQuickAddModal.tsx`, `utils/categoryOptions.ts`).
    - **Stock tab:** Pack size, Weight and package fields removed from the form, the variant window and the payloads.
    - **Crop:** `react-easy-crop` window (`images/CropModal.tsx`), square for gallery uploads and replacements; "2.1 MB → 148 KB" after upload.
    - **Product story:** `components/products/story/` on the Content tab of the edit page (up to 5 pictures at 4:3, reorder, alt text, delete); YouTube link field with preview (add and edit).
    - **Barcodes:** `bwip-js` `BarcodeView` (EAN-13, else Code 128) on the Stock tab, variant window and variant grid, Download PNG for Active products; a saved barcode can't be cleared.
    - **Labels:** Print labels window (Active products, `products.view`) and Settings → Labels (`settings/labels`).
    - **POS:** Enter on a scanned or typed barcode calls `pos/scan` and adds the variant (`components/pos/scanPick.ts`); no match falls back to search.
    - **Tests:** new `pnpm test` (Node's built-in test runner, `scripts/test/`), 48 tests.
  - **Checks:** tsc 0; lint baseline (7 errors / 12 warnings); `pnpm build` OK; `pnpm test` 48/48. Not run in a browser yet.
  - **To check in QA:** crop on a trackpad and a mouse, print preview on a 50×25 roll and an A4 sheet (margins "None"), a USB scanner on the POS.
  - **Open:** Warehouse Staff and Store Admin print labels without price and MRP (they can't read the tax settings). QR codes wait for the client's domain.
- **Hardware specifications, built 2026-12-10 on `feature/hardware-specs` (off `main` 26fbd77). Merged into `main` and pushed 2026-12-10 (`e0dd4ad`). Phase 16 NOT yet on the test-deploy project. Needs Phase 16 on the database, then QA in a browser.** (decisions D-790 to D-805)
  - **What changed:**
    - **Specifications tab:** a "Hardware specifications" block (`components/products/spec-fields/`): pick lists with "+ Add new…" (products.create/edit or settings.edit), number + unit fields, Number of holes. Free rows stay under "Other specifications".
    - **Options editor:** each option is Custom or a hardware field (list values or number + unit); fields used by options show "Varies by option".
    - **Settings → Product specifications** (`settings/product-specs`): add, rename, hide/show, reorder. Read-only without settings.edit.
  - **Checks:** tsc 0; lint baseline (7 errors / 12 warnings); `pnpm build` OK; headless browser run against the in-memory backend.
- **Pricing fields, built 2026-12-08 on `feature/pricing-fields` (off `main` 4ae07d3). Merged into `main` and pushed 2026-12-10 (`26fbd77`). Needs Phase 15 on the database, then QA in a browser.** (decisions D-770 to D-784)
  - **What changed:** labels "Selling price B2C", "Selling price B2B" (B2B also on Add Product), "Purchase price". "N% off MRP" under both selling prices and "With GST ₹X" under every amount (product form and variant window). Company / CD / Quarterly discount (%) fields for roles with `products.view_cost`, with "Net purchase price ₹X · with GST ₹Y"; the margin readout and the variant grid use the net cost. Price history labels for the new fields and the purchase GST rate. New: `utils/margin.ts` `netCost` / `discountOnMrp`, `product-form/fields/WithGstLine.tsx`.
  - **Checks:** tsc 0; lint at baseline (7 errors / 12 warnings, none in touched files); `pnpm build` OK; headless Chromium run of the product form, Add Product, variant grid and variant window against the backend on its in-memory test database (Super Admin and Store Manager).
- **C4 Inventory built 2026-10-25 on `feature/c4-inventory` (off `feature/stage-r`, head `f964c0e`). Merged into `main` 2026-11-15 and pushed; browser QA on the test deploy 2026-11-16 (QA-C4-02 fixed, `main` @ `49354c6`; open Lows QA-C4-05 to QA-C4-10).** (decisions D-740 to D-755)
  - **What changed, in plain words:** the Inventory page has tabs: Stock, History, Arrivals, Expiring and Reports (tabs hidden by permission). Stock changes use corrections with a fixed reason. Arrival form (supplier, cost, purchase GST, batch, dates). History shows every change with before, after, reason and user. Reorder level on the product form and variant modal. Settings → Inventory (warning days, alert emails). Reports tab downloads Excel files with filters.
  - **Checks:** tsc 0; lint **7 errors / 12 warnings** (baseline); `pnpm build` OK. Not run in a browser yet.
  - **Known:** the History user filter needs `admin_access.view`; the Store Manager cannot record arrivals by default (no `products.view_cost`).
- **Stage R rework built 2026-10-25 on `feature/stage-r` (off `main`, head `01d7e2b`). Merged into `main` 2026-11-15 and pushed. Awaiting user QA.** (decisions D-601 to D-720, D-721 to D-731)
  - **What changed, in plain words:** price fields are labelled "(without GST)" (Selling price, MRP, Minimum selling price, B2B price, Cost price). New B2B price and Purchase GST rate fields, and the readout `Cost with GST ₹X · Profit ₹Y · Margin Z%` (only with `products.view_cost`). The tax switch reads "Prices are typed including GST" (off by default). POS tiles show the price with GST and never show a guessed price as exact. Store pickup is gone from the order types. Category pickers show two levels with a hint when nothing can be chosen (also in the archive dialog and for a product still on a main category).
  - **Checks:** tsc 0; lint **7 errors / 12 warnings**; `pnpm build` OK. Not run in a browser yet.
- **C3 Pricing and Tax (Phase 1), built, reviewed and QA'd in a browser 2026-10-10 merged into `main` 2026-10-10 @ `cac8520` (branch head `4b93246`, off `main` fd0fca1). Pushed since; needs the backend `feature/pricing-c3` and Phase 12 (applied on dev); awaiting user QA** (checklist `.claude/qa-report/2026-10-09-multi-pricing-c3-user-checklist.md`; QA report `.claude/qa-report/2026-10-09-multi-pricing-c3-qa.md`). Fixes B48 (admin side) and B52.
  - **Settings → Tax** (`src/app/(admin)/settings/tax/page.tsx`, `src/components/settings/tax/`): General (GSTIN, state, "Prices include GST" with a warning when turned off, default and delivery GST rate, round to rupee), GST rates, HSN codes. "Tax" in the sidebar for `settings.view`; edits need `settings.edit`.
  - **Product form:** Selling price, MRP, Minimum selling price, GST rate (filled from the HSN list, 300 ms debounce), cost before GST with live "Margin ₹X (Y%) · Markup Z%" (only with `products.view_cost`; the key is never sent without it), "Customer pays" helper line; `PriceReasonModal` on price changes; Price history tab. Same fields in the variant modal and grid. Data layer: `src/services/taxSettings.service.ts`, `src/hooks/useTaxSettings.ts`, `src/utils/margin.ts`.
  - **Orders and POS:** the order page shows HSN, GST %, taxable value and tax per line, then taxable value, CGST, SGST, round off (older orders: one "GST" row; label "Coupon discount"). POS totals come from `POST /pos/quote` (Complete Sale disabled while a quote is stale or failed), with a coupon field; the receipt has GSTIN, HSN, rate, CGST/SGST, coupon and round off. The 18% constant is gone.
  - **Money format (QA-C3-01):** `formatCurrency` shows ₹500 for whole rupees and two decimals otherwise (₹839.99), never rounded to rupees.
  - **Checks:** tsc 0; lint **7 errors / 12 warnings**; `pnpm build` OK.
  - **Deferred Low QA findings:** POS totals squeeze the item list at 1280×720 (QA-C3-04), "None" for an empty old value in Price history (QA-C3-05), "View Cost" row label in Roles & Permissions (QA-C3-06), `PermissionGuard` hydration warning (QA-C3-09, older), `?tab=gst-rates` URL (QA-C3-12).
- **C2.5 follow-up sweep, built 2026-10-09 on `fix/c2-5` @ `159139e` (off `main` 85827e9). Merged into `main` 2026-10-09 (`fd0fca1`) and pushed since; awaiting QA in a browser** (decisions `docs/decision/2026-10-09-c2-5-sweep.md`). Fixes B60, B61, B62, B74, B75, B76 (admin side), B93 (admin side), B94 to B98.
  - **Categories:** the parent list offers only parents the server accepts; new categories under a non-Active parent default to Draft; clearing the code in edit mode is blocked; archived categories show channel and featured fields read-only; Delete follows the category detail's direct product count and all children, with the delete dialog in its own file.
  - **Brands:** the brand picker and the product-list brand filter search on the server (no 100-brand stop); for roles without `brands.view` the list filter is hidden and the product-form picker shows a read-only box; Delete follows `product_count_all`; deleting a brand clears its detail cache.
  - **Products:** archived products open as a read-only view (no "Access denied"), with Restore still working and no Edit link on archived rows; unsaved form edits survive when a product gains or loses options; an image with no type shows "Not set"; first upload is typed "main", later ones send no type; reorder state clears after success; no duplicate error toasts; half-typed tags are kept; description cap 20,000; large-file warning before upload; category images have no minimum pixel size (50 MP ceiling).
  - **Tidy:** shared query keys (`src/hooks/queryKeys.ts`); `TextArea` and `Select` take an `id`; `ProductForm`, `ImageManager` and `VariantModal` are split into `product-form/`, `images/` and `variant-modal/` files.
  - **Checks:** tsc 0; lint **7 errors / 12 warnings**; `pnpm build` OK. Not run in a browser yet (manual checks are in the QA part).
- **Products C2, built on `feature/products-c2` @ `8645065` and since merged into `main`; awaiting user QA** (`.claude/qa-report/2026-10-05-multi-products-c2-user-checklist.md`). Needs the backend `feature/products-c2` and its Phase 9 migration. Follow-ups B94–B98 in `docs/BUGS.md`: fixed in C2.5.
  - **Data layer:** product/brand types and services, `useBrands`, new product hooks (archive, restore, options, generate, image PATCH/reorder), `src/utils/productRules.ts`, `src/utils/formHelpers.ts` (`preventEnterSubmit`), `src/hooks/catalogInvalidation.ts` (stock changes refresh products, inventory and the low-stock widget together).
  - **Brands:** `src/app/(admin)/brands/page.tsx`, `BrandFormModal` (portaled), `BrandPicker` (search, "(inactive)", add new); top-level "Brands" nav item gated `brands.view`.
  - **Product form:** shared `src/components/products/ProductForm.tsx` for add and edit (Basics, Pricing & stock, Identity, Content, Specifications, Purchase limits); new products default to Draft; edit sends only changed fields; publish problems and duplicate warnings shown.
  - **Edit page:** `OptionsEditor`, `VariantGrid` (SKU lock, generate missing combinations), rewritten `VariantModal`, `ImageManager` (drag reorder, primary, alt text, type, variant link, replace, 2 MB / 8-image checks).
  - **List:** status and brand filters, brand column, status badge, variant count, price range, Archive / Restore, Delete only for drafts.
  - **Consumers checked:** POS, inventory, low-stock widget, wishlists, order detail need no change.
  - **Checks:** tsc 0; lint **8 errors / 12 warnings** (below the 10 / 15 baseline); `pnpm build` OK. No browser run.
- **Categories C1, merged into `main` 2026-10-04 @ `e4d0315`**, awaiting user QA. Follow-ups: B58-B78 in `docs/BUGS.md` (`.claude/qa-report/2026-10-04-multi-categories-c1-user-checklist.md`):
  - **Shared form:** `src/components/categories/CategoryForm.tsx` (code, status, parent up to level 2, App/Web/POS, featured, icon/thumbnail/banner with a 2 MB limit; edits send only changed fields).
  - **Category list:** code, in-stock/total, status badge, "Hidden by parent", channel chips, featured star, show-archived toggle, archive dialog (moves products), restore, delete only when empty with the corrected copy (B31).
  - **Product dropdowns:** full category paths via `src/utils/categoryOptions.ts`.
  - **Checks:** tsc 0, lint 10 errors / 15 warnings (below baseline), build OK.
  - **Depends on:** the backend C1 code and its migration (`create_phase8_categories.sql`).
- Stage A is merged and awaiting user QA (checklist: `.claude/qa-report/2026-10-04-multi-stage-a-user-checklist.md`)

## Next Up
- **Counter screen:** the real-Chrome pass and the QA report `.claude/qa-report/2026-12-24-admin-pos-counter-screen-qa.md` (controller), then the deferred minors as the owner rules.
- **User:** merge `feature/pos` into `main` after the backend, then push after Phases 15 to 19 are on the databases; check Print 80 mm and A4 on a real printer.
- **User QA in a browser:** custom specification fields (after Phase 19) and product photos on `feature/pos`; the POS counter screen and POS billing on `feature/pos` (after Phase 18, with the plan's "Things to check by hand in QA"); product form changes on `feature/pos` (after Phase 17: crop on a trackpad and a mouse, print preview on a 50×25 roll and an A4 sheet with margins "None", a USB scanner on the POS); pricing fields and hardware specs (after Phases 15 and 16 on the test deploy); the older C3 checklist, Stage R, C2.5, C2, C1 and Stage A passes. Then merge `feature/pos` into `main` after the backend.
- **Small fixes:** QA-C4-06 to QA-C4-09; QA-C3-04, 05, 09, 12 (06 fixed in POS billing); labels with price and MRP for Warehouse Staff and Store Admin.
- Template-derived components still need auditing: remove or replace demo / placeholder data.

## Blocked / Waiting on
- None. (`pnpm build` passes; lint is 7 errors / 10 warnings, under the 7 / 12 baseline.)

## Notes for next session
- `pnpm test` (Node's built-in test runner, `scripts/test/`, `*.test.ts` next to the code, 376 tests) exists on `feature/pos`; no component tests yet.
- Confirm auth cookie format still matches backend JWT expectations after the login response shape change (`admin.role` is now an object `{key, name, is_super}`, not a string; `status` replaces `is_active`).
