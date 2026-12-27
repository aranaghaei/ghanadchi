import { apiRequest } from "@/lib/api/client";

export interface CancelBuyerOrderResponse {
  id: string;
  status: "CANCELLED";
  cancelledAt: string | null;
}

/**
 * Cancels a buyer order through the authenticated, organization-scoped API.
 * The backend releases active stock reservations transactionally and records
 * the supplied reason in order status history.
 */
export async function cancelBuyerOrder(
  orderId: string,
  reason: string,
): Promise<CancelBuyerOrderResponse> {
  const normalizedReason = reason.trim();
  if (!orderId.trim()) {
    throw new Error("شناسه سفارش معتبر نیست.");
  }
  if (!normalizedReason || normalizedReason.length > 500) {
    throw new Error("دلیل لغو باید بین ۱ تا ۵۰۰ نویسه باشد.");
  }

  return apiRequest<CancelBuyerOrderResponse>(
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({ reason: normalizedReason }),
    },
  );
}
