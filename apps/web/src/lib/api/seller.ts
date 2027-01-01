import { apiRequest } from "@/lib/api/client";

export interface SellerCategoryRef { id: string; name: string; slug: string }
export interface SellerMedia {
  id: string; productId: string; type: string; storageKey: string; thumbnailKey: string | null;
  mediumKey: string | null; altText: string | null; title: string | null; sortOrder: number; isPrimary: boolean; createdAt: string;
}
export interface SellerAttribute { id?: string; name: string; value: string; unit: string | null; sortOrder?: number }
export interface SellerInventoryLevel {
  id: string; warehouseId: string; offerId: string; onHandQuantity: string; reservedQuantity: string;
  warehouse: { id: string; name: string };
}
export interface SellerOffer {
  id: string; storeId: string; productId: string; variantId: string | null; sellerSku: string | null;
  status: string; priceType: string; currency: string; unitPrice: string | null;
  minimumQuantity: string; maximumQuantity: string | null; quantityStep: string; preparationDays: number;
  createdAt: string; updatedAt: string;
  product: {
    id: string; name: string; slug: string; shortDescription: string | null; description: string | null;
    baseUnit: string; status: string;
    categories: Array<{ category: SellerCategoryRef; isPrimary: boolean }>;
    variants: Array<{ id: string; name: string; sku: string | null; unit: string }>;
    media: SellerMedia[];
    attributes: SellerAttribute[];
  };
  priceTiers: Array<{ id: string; minimumQuantity: string; maximumQuantity: string | null; unitPrice: string }>;
  inventoryLevels: SellerInventoryLevel[];
}

export interface SellerProductsResponse { items: SellerOffer[] }

export function listSellerProducts() {
  return apiRequest<SellerProductsResponse>("/seller/products");
}

export interface SellerProductUpdateInput {
  name?: string; categoryId?: string; unit?: string; priceToman?: string; minimumQuantity?: string;
  preparationDays?: number; shortDescription?: string; description?: string; sku?: string;
}

export function updateSellerOffer(offerId: string, input: SellerProductUpdateInput) {
  return apiRequest<{ message: string }>(`/seller/products/${encodeURIComponent(offerId)}`, {
    method: "PATCH", body: JSON.stringify(input),
  });
}

export function uploadSellerProductImage(productId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<{ message: string; image: SellerMedia }>(`/seller/products/${encodeURIComponent(productId)}/images`, {
    method: "POST", body: form,
  });
}

export function deleteSellerProductImage(productId: string, mediaId: string) {
  return apiRequest<{ message: string }>(`/seller/products/${encodeURIComponent(productId)}/media/${encodeURIComponent(mediaId)}`, { method: "DELETE" });
}

export function setPrimarySellerProductImage(productId: string, mediaId: string) {
  return apiRequest<{ message: string }>(`/seller/products/${encodeURIComponent(productId)}/media/${encodeURIComponent(mediaId)}/primary`, { method: "PATCH" });
}

export function saveSellerProductAttributes(productId: string, attributes: SellerAttribute[]) {
  return apiRequest<{ message: string; attributes: SellerAttribute[] }>(`/seller/products/${encodeURIComponent(productId)}/attributes`, {
    method: "PUT", body: JSON.stringify({ attributes: attributes.map(({ name, value, unit }) => ({ name, value, unit: unit ?? "" })) }),
  });
}

export function submitSellerOffer(offerId: string) {
  return apiRequest<{ message: string }>(`/seller/products/${encodeURIComponent(offerId)}/submit`, { method: "POST" });
}
export function withdrawSellerOffer(offerId: string) {
  return apiRequest<{ message: string }>(`/seller/products/${encodeURIComponent(offerId)}/withdraw`, { method: "POST" });
}
export function deactivateSellerOffer(offerId: string) {
  return apiRequest<{ message: string }>(`/seller/products/${encodeURIComponent(offerId)}/deactivate`, { method: "POST" });
}

export interface SellerCategoryNode {
  id: string; parentId: string | null; name: string; slug: string; isActive: boolean;
  _count?: { products?: number; children?: number }; children?: SellerCategoryNode[];
}

export function listSellerCategories() {
  return apiRequest<SellerCategoryNode[]>("/catalog/categories");
}

export type SellerInventoryResponse = {
  items: Array<{
    id: string; warehouseId: string; offerId: string; onHandQuantity: string; reservedQuantity: string;
    availableQuantity: string; updatedAt: string;
    warehouse: { id: string; name: string; code: string };
    offer: { id: string; sellerSku: string | null; unitPrice: string | null; product: { id: string; name: string; slug: string; baseUnit: string } };
  }>;
  reservations: Array<{
    id: string; offerId: string; warehouseId: string; quantity: string; status: string; expiresAt: string;
    orderItemId: string | null; referenceType: string | null; referenceId: string | null; createdAt: string;
  }>;
  movements: Array<{
    id: string; offerId: string; warehouseId: string; type: string; quantity: string;
    referenceType: string | null; referenceId: string | null; note: string | null; createdAt: string;
  }>;
};

export function listSellerInventory() {
  return apiRequest<SellerInventoryResponse>("/seller/inventory");
}

export function adjustSellerInventory(input: {
  warehouseId: string; offerId: string; direction: "IN" | "OUT"; quantity: string; note?: string | undefined; idempotencyKey: string;
}) {
  return apiRequest<{ reused: boolean; onHandQuantity?: string; reservedQuantity?: string }>("/seller/inventory/adjustments", {
    method: "POST", body: JSON.stringify(input),
  });
}

export interface SellerOrderRow {
  id: string; sellerOrderNumber: string; status: string; currency: string; totalAmount: string;
  confirmedAt: string | null; shippedAt: string | null; deliveredAt: string | null; createdAt: string; sellerNote: string | null;
  order: {
    orderNumber: string; placedAt: string; customerNote: string | null; shippingAddressSnapshot: unknown;
    buyerOrganization: { name: string };
  };
  items: Array<{ productTitle: string; variantTitle: string | null; quantity: string; productUnit: string; lineTotalAmount: string }>;
  statusHistory: Array<{ fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>;
  shipments?: Array<{ id: string; status: string; carrierName: string | null; trackingCode: string | null; createdAt: string }>;
}

export interface SellerOrderDetail {
  id: string; sellerOrderNumber: string; status: string; currency: string;
  subtotalAmount: string; discountAmount: string; shippingAmount: string; taxAmount: string; totalAmount: string;
  sellerNote: string | null; confirmedAt: string | null; shippedAt: string | null; deliveredAt: string | null;
  completedAt: string | null; cancelledAt: string | null; createdAt: string; updatedAt: string;
  order: {
    id: string; orderNumber: string; placedAt: string; customerNote: string | null; shippingAddressSnapshot: Record<string, unknown> | null;
    buyerOrganization: { name: string };
    paymentIntent: { status: string; amountRials: string; succeededAt: string | null } | null;
  };
  items: Array<{ id: string; productTitle: string; variantTitle: string | null; sellerSku: string | null; quantity: string; productUnit: string; unitPrice: string; discountAmount: string; taxAmount: string; lineTotalAmount: string }>;
  statusHistory: Array<{ id: string; fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>;
  shipments: Array<{
    id: string; status: string; carrierName: string | null; carrierService: string | null; trackingCode: string | null;
    packageCount: number; shippedAt: string | null; deliveredAt: string | null; createdAt: string;
    events: Array<{ id: string; status: string; location: string | null; note: string | null; occurredAt: string }>;
  }>;
  settlement: { status: string; netAmountRials: string; commissionRials: string } | null;
}

export function listSellerOrders() {
  return apiRequest<SellerOrderRow[]>("/seller/orders");
}

export function getSellerOrder(id: string) {
  return apiRequest<SellerOrderDetail>(`/seller/orders/${encodeURIComponent(id)}`);
}

export function updateSellerOrderStatus(id: string, status: string, reason: string) {
  return apiRequest(`/seller/orders/${encodeURIComponent(id)}/status`, {
    method: "POST", body: JSON.stringify({ status, reason }),
  });
}

export function createSellerShipment(input: {
  sellerOrderId: string; carrierName?: string | undefined; carrierService?: string | undefined; trackingCode?: string | undefined; packageCount?: number | undefined; notes?: string | undefined;
}) {
  return apiRequest<{ id: string }>("/seller/shipments", { method: "POST", body: JSON.stringify(input) });
}

export interface SellerShipment {
  id: string; sellerOrderId: string; status: string; carrierName: string | null; carrierService: string | null;
  trackingCode: string | null; packageCount: number; totalWeightGrams: number | null; notes: string | null;
  shippedAt: string | null; deliveredAt: string | null; createdAt: string;
  sellerOrder?: { sellerOrderNumber: string; status: string; order: { orderNumber: string } };
  events: Array<{ id: string; status: string; location: string | null; note: string | null; occurredAt: string }>;
}

export function listSellerShipments() {
  return apiRequest<SellerShipment[]>("/seller/shipments");
}

export function updateSellerShipmentStatus(id: string, input: { status: string; trackingCode?: string | undefined; carrierName?: string | undefined; note?: string | undefined; location?: string | undefined }) {
  return apiRequest<SellerShipment>(`/seller/shipments/${encodeURIComponent(id)}/status`, {
    method: "POST", body: JSON.stringify(input),
  });
}

export interface SellerPaymentOverview {
  storeName: string;
  currency: string;
  summary: {
    orderCount: number; paidOrderCount: number; pendingOrderCount: number;
    paidAmountRials: string; pendingAmountRials: string; grossSettledRials: string; commissionRials: string;
    netRevenueRials: string; paidOutRials: string; completedPayoutsRials: string;
    availableForPayoutRials: string; openPayoutRequestsRials: string;
    settlementCount: number; payoutRequestCount: number; payoutStatus: string;
  };
  rows: Array<{
    id: string; sellerOrderNumber: string; orderNumber: string; orderStatus: string; currency: string;
    amountRials: string; paymentStatus: string; paidAt: string | null; providerReference: string | null; createdAt: string;
  }>;
  settlements: Array<{
    id: string; sellerOrderId: string; orderNumber: string; sellerOrderNumber: string; grossAmountRials: string;
    commissionBps: number; commissionRials: string; netAmountRials: string; status: string;
    payoutReference: string | null; payoutNote: string | null; createdAt: string; paidAt: string | null;
  }>;
  payoutRequests: Array<{
    id: string; amountRials: string; currency: string; status: string; note: string | null; adminNote: string | null;
    payoutReference: string | null; createdAt: string; updatedAt: string;
  }>;
  note: string;
}

export function getSellerPayments() {
  return apiRequest<SellerPaymentOverview>("/seller/payments");
}

export function createSellerPayoutRequest(input: { amountRials: string; note?: string | undefined }) {
  return apiRequest<{ message: string }>("/seller/payments/payout-requests", {
    method: "POST", body: JSON.stringify(input),
  });
}

// ---- Wholesale price tiers -------------------------------------------------
export interface PriceTierInput { minimumQuantity: string; maximumQuantity?: string | null; unitPriceToman: string }
export function replaceSellerPriceTiers(offerId: string, tiers: PriceTierInput[]) {
  return apiRequest<{ message: string; tiers: SellerOffer["priceTiers"] }>(`/seller/products/${encodeURIComponent(offerId)}/price-tiers`, {
    method: "PUT", body: JSON.stringify({ tiers }),
  });
}

// ---- Bulk import -----------------------------------------------------------
export interface BulkProductRow {
  name: string; categorySlug: string; unit: string; priceToman: string;
  minimumQuantity?: string | undefined; stockQuantity?: string | undefined; brandSlug?: string | undefined; sku?: string | undefined;
  shortDescription?: string | undefined; description?: string | undefined;
}
export function bulkCreateSellerProducts(rows: BulkProductRow[]) {
  return apiRequest<{ message: string; createdCount: number; items: Array<{ offerId: string; productId: string; name: string; rowNo: number }> }>("/seller/products/bulk", {
    method: "POST", body: JSON.stringify({ rows }),
  });
}

// ---- Customers -------------------------------------------------------------
export interface SellerCustomer {
  organizationId: string; name: string; type: string; ordersCount: number;
  totalSpentRials: string; lastOrderAt: string; city: string | null; status: string;
}
export interface SellerCustomersResponse {
  summary: { totalCustomers: number; repeatCustomers: number; newCustomers: number; inactiveCustomers: number };
  items: SellerCustomer[];
}
export function getSellerCustomers() { return apiRequest<SellerCustomersResponse>("/seller/customers"); }

// ---- Reports ---------------------------------------------------------------
export interface SellerSalesReport {
  range: { from: string; to: string };
  summary: { ordersCount: number; totalQuantity: number; revenueRials: string; averageOrderRials: string };
  byCategory: Array<{ categoryId: string; name: string; slug: string; quantity: number; revenueRials: string; sharePercent: number }>;
  trend: Array<{ date: string; revenueRials: string; ordersCount: number }>;
}
export function getSellerSalesReport(from?: string, to?: string) {
  const qs = new URLSearchParams();
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  const query = qs.toString();
  return apiRequest<SellerSalesReport>(`/seller/reports/sales${query ? `?${query}` : ""}`);
}
export interface SellerRevenueReport {
  summary: {
    ordersCount: number; grossSalesRials: string; monthRevenueRials: string; settledNetRials: string;
    commissionRials: string; paidOutRials: string; readyForPayoutRials: string; needsReviewRials: string; settlementsCount: number;
  };
  byCategory: Array<{ categoryId: string; name: string; slug: string; quantity: number; revenueRials: string; sharePercent: number }>;
  settlements: Array<{ status: string; grossAmountRials: string; commissionRials: string; netAmountRials: string; paidAt: string | null; createdAt: string }>;
}
export function getSellerRevenueReport() { return apiRequest<SellerRevenueReport>("/seller/reports/revenue"); }

// ---- Profile / company / verification / store settings ---------------------
export interface SellerProfileResponse {
  role: string;
  organization: {
    id: string; name: string; legalName: string | null; slug: string; type: string; status: string;
    nationalId: string | null; registrationNo: string | null; economicCode: string | null;
    description: string | null; website: string | null; email: string | null; phone: string | null; updatedAt: string;
    addresses: Array<{ id: string; title: string; province: string; city: string; addressLine: string; postalCode: string | null; phone: string | null; isDefault: boolean }>;
    store: {
      id: string; name: string; slug: string; description: string | null; status: string; supportPhone: string | null;
      supportEmail: string | null; preparationDays: number; minimumOrderNote: string | null;
      ratingAverage: string | number; ratingCount: number; publishedAt: string | null; createdAt: string; updatedAt: string;
    };
  };
  verification: VerificationCaseView | null;
  message?: string;
}
export interface VerificationDocumentView {
  id: string; documentType: string; originalName: string; mimeType: string; fileSize: string;
  isApproved: boolean; reviewNote: string | null; createdAt: string;
}
export interface VerificationCaseView {
  id: string; type: string; status: string; referenceCode: string | null; submittedAt: string | null;
  reviewedAt: string | null; rejectionReason: string | null; createdAt: string; documents: VerificationDocumentView[];
}
export interface SellerProfileUpdateInput {
  legalName?: string; nationalId?: string; registrationNo?: string; economicCode?: string;
  description?: string; website?: string; email?: string; phone?: string;
  name?: string; storeDescription?: string; supportPhone?: string; supportEmail?: string;
  preparationDays?: number; minimumOrderNote?: string;
}
export function getSellerProfile() { return apiRequest<SellerProfileResponse>("/seller/profile"); }
export function getSellerCompany() { return apiRequest<SellerProfileResponse>("/seller/company"); }
export function getSellerVerification() { return apiRequest<SellerProfileResponse>("/seller/verification"); }
export function updateSellerProfile(input: SellerProfileUpdateInput) {
  return apiRequest<SellerProfileResponse>("/seller/profile", { method: "PATCH", body: JSON.stringify(input) });
}
export function updateSellerCompany(input: SellerProfileUpdateInput) {
  return apiRequest<SellerProfileResponse>("/seller/company", { method: "PATCH", body: JSON.stringify(input) });
}
export function updateSellerStore(input: SellerProfileUpdateInput) {
  return apiRequest<SellerProfileResponse>("/seller/store", { method: "PATCH", body: JSON.stringify(input) });
}
export function uploadSellerVerificationDocument(input: { documentType: string; fileName: string; mimeType: string; contentBase64: string }) {
  return apiRequest<{ message: string; document: VerificationDocumentView; caseStatus: string }>("/seller/verification/documents", {
    method: "POST", body: JSON.stringify(input),
  });
}
export function submitSellerVerification() {
  return apiRequest<SellerProfileResponse>("/seller/verification/submit", { method: "POST" });
}
