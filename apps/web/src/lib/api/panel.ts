import { API_BASE_URL, apiRequest, ApiError } from "./client";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationsResponse = { items: NotificationItem[]; unreadCount: number };

export function listNotifications(unreadOnly = false) {
  return apiRequest<NotificationsResponse>(`/notifications${unreadOnly ? "?unreadOnly=true" : ""}`);
}
export function markNotificationRead(id: string) {
  return apiRequest<{ success: boolean }>(`/notifications/${id}/read`, { method: "POST", body: JSON.stringify({}) });
}
export function markAllNotificationsRead() {
  return apiRequest<{ success: boolean; count: number }>("/notifications/read-all", { method: "POST", body: JSON.stringify({}) });
}

export type TicketAttachment = { id: string; fileName: string; mimeType: string; sizeBytes: number; createdAt?: string };
export type TicketMessage = {
  id: string;
  authorUserId: string;
  authorRole: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
  attachments: TicketAttachment[];
};
export type TicketSummary = {
  id: string;
  ticketNumber: string;
  audience: "BUYER" | "SELLER";
  category: string;
  priority: string;
  status: string;
  subject: string;
  orderId: string | null;
  storeId: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
};
export type TicketDetail = TicketSummary & { messages: TicketMessage[] };

export type AttachmentUpload = { fileName: string; mimeType: string; contentBase64: string };

export function supportBase(scope: "buyer" | "seller" | "admin") {
  return scope === "admin" ? "/admin/support/tickets" : `/${scope}/support/tickets`;
}

export function fileToAttachment(file: File): Promise<AttachmentUpload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("خواندن فایل ناموفق بود."));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.slice(result.indexOf(",") + 1) : result;
      resolve({ fileName: file.name, mimeType: file.type, contentBase64: base64 });
    };
    reader.readAsDataURL(file);
  });
}

export async function downloadTicketAttachment(scope: "buyer" | "seller" | "admin", ticketId: string, attachmentId: string, fileName: string) {
  const url = `${API_BASE_URL}${supportBase(scope)}/${ticketId}/attachments/${attachmentId}/download`;
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new ApiError("دریافت فایل پیوست ناموفق بود.", response.status);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export const TICKET_CATEGORY_LABELS: Record<string, string> = {
  ORDER: "سفارش",
  PAYMENT: "پرداخت",
  SHIPPING: "ارسال",
  PRODUCT: "محصول",
  ACCOUNT: "حساب کاربری",
  VERIFICATION: "احراز هویت",
  SETTLEMENT: "تسویه مالی",
  OTHER: "سایر",
};
export const TICKET_PRIORITY_LABELS: Record<string, string> = {
  LOW: "کم",
  NORMAL: "عادی",
  HIGH: "زیاد",
  URGENT: "فوری",
};
export const TICKET_STATUS_LABELS: Record<string, string> = {
  OPEN: "باز",
  IN_PROGRESS: "در حال بررسی",
  CLOSED: "بسته‌شده",
};
