import { apiRequest } from "./client";

export type ApiCartItem = { id: string; offerId: string; quantity: string; note: string | null; productName: string; productSlug: string; baseUnit: string; storeName: string; storeSlug: string; sellerSku: string | null; unitPrice: string | null; currency: string; minQuantity: string; maxQuantity: string | null; quantityStep: string; availableQuantity: string };
export type ApiCart = { id: string | null; items: ApiCartItem[]; total: string; currency: string };
export type ApiAddress = { id: string; title: string; recipient: string; phone: string; province: string; city: string; district?: string | null; postalCode: string; addressLine: string; isDefault: boolean };

export function getCart() { return apiRequest<ApiCart>("/buyer/cart"); }
export function addCartItem(input: { offerId: string; quantity: number; note?: string }) { return apiRequest<ApiCart>("/buyer/cart/items", { method: "POST", body: JSON.stringify(input) }); }
export function updateCartItem(id: string, quantity: number) { return apiRequest<ApiCart>(`/buyer/cart/items/${id}`, { method: "PATCH", body: JSON.stringify({ quantity }) }); }
export function removeCartItem(id: string) { return apiRequest<ApiCart>(`/buyer/cart/items/${id}`, { method: "DELETE" }); }
export function clearCartApi() { return apiRequest<ApiCart>("/buyer/cart", { method: "DELETE" }); }
export function listAddresses() { return apiRequest<ApiAddress[]>("/buyer/addresses"); }
export function createAddress(input: Omit<ApiAddress, "id"> & { isDefault?: boolean }) { return apiRequest<ApiAddress>("/buyer/addresses", { method: "POST", body: JSON.stringify(input) }); }
export function updateAddress(id: string, input: Omit<ApiAddress, "id"> & { isDefault?: boolean }) { return apiRequest<ApiAddress>(`/buyer/addresses/${id}`, { method: "PATCH", body: JSON.stringify(input) }); }
export function deleteAddress(id: string) { return apiRequest<{ success: boolean }>(`/buyer/addresses/${id}`, { method: "DELETE" }); }
export function checkoutPreview() { return apiRequest<{ cartId: string; items: any[]; subtotal: string; total: string; currency: string }>("/buyer/checkout/preview"); }
export function createCheckout(input: { shippingAddressId: string; billingAddressId?: string; notes?: string; idempotencyKey: string }) {
  return apiRequest<{ id: string; orderNumber: string; status: string; totalAmount: string; currency: string; reused: boolean }>("/buyer/checkout", { method: "POST", headers: { "Idempotency-Key": input.idempotencyKey }, body: JSON.stringify({ shippingAddressId: input.shippingAddressId, billingAddressId: input.billingAddressId, notes: input.notes }) });
}
export function startPayment(orderId: string, idempotencyKey: string) {
  return apiRequest<{ paymentIntentId: string; paymentAttemptId: string; amountRials: string; currency: string; redirectUrl: string; reused: boolean }>(`/payments/orders/${orderId}/checkout`, { method: "POST", headers: { "Idempotency-Key": idempotencyKey }, body: JSON.stringify({}) });
}
export function getBuyerOrder(id: string) { return apiRequest<any>(`/buyer/orders/${id}`); }
