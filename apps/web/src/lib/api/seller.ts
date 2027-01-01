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
