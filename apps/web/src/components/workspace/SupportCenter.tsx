"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import {
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  downloadTicketAttachment,
  fileToAttachment,
  supportBase,
  type AttachmentUpload,
  type TicketDetail,
  type TicketSummary,
} from "@/lib/api/panel";
import styles from "./workspace.module.css";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export function SupportCenter({
  scope,
  eyebrow,
  title,
  description,
}: {
  scope: "buyer" | "seller" | "admin";
  eyebrow: string;
  title: string;
  description: string;
}) {
  const base = supportBase(scope);
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [counts, setCounts] = useState<Array<{ status: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("");

  const [category, setCategory] = useState("ORDER");
  const [priority, setPriority] = useState("NORMAL");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [orderId, setOrderId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [creating, setCreating] = useState(false);

  const [selected, setSelected] = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [replyBusy, setReplyBusy] = useState(false);
  const [adminStatus, setAdminStatus] = useState("");
  const [adminPriority, setAdminPriority] = useState("");

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (scope === "admin") {
        const params = new URLSearchParams();
        if (statusFilter) params.set("status", statusFilter);
        if (audienceFilter) params.set("audience", audienceFilter);
        const result = await apiRequest<{ items: TicketSummary[]; counts: Array<{ status: string; count: number }> }>(`${base}?${params.toString()}`);
        setTickets(result.items);
        setCounts(result.counts);
      } else {
        const params = new URLSearchParams();
        if (statusFilter) params.set("status", statusFilter);
        const result = await apiRequest<TicketSummary[]>(`${base}?${params.toString()}`);
        setTickets(Array.isArray(result) ? result : []);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت تیکت‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [base, scope, statusFilter, audienceFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadList(), 0);
    return () => window.clearTimeout(timer);
  }, [loadList]);

  const openTicket = useCallback(async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const detail = await apiRequest<TicketDetail>(`${base}/${id}`);
      setSelected(detail);
      setAdminStatus(detail.status);
      setAdminPriority(detail.priority);
      setReplyBody("");
      setFiles([]);
      setReplyFiles([]);
      setIsInternal(false);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت جزئیات تیکت ناموفق بود.");
    } finally {
      setDetailLoading(false);
    }
  }, [base]);

  useEffect(() => {
    const param = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("ticket") : null;
    if (param) {
      const timer = window.setTimeout(() => void openTicket(param), 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [openTicket]);

  async function buildAttachments(list: File[]): Promise<AttachmentUpload[]> {
    if (list.length > 3) throw new Error("حداکثر ۳ فایل پیوست مجاز است.");
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "text/plain"];
    for (const file of list) {
      if (!allowed.includes(file.type)) throw new Error("نوع فایل پیوست مجاز نیست.");
      if (file.size > MAX_FILE_BYTES) throw new Error("حجم هر فایل پیوست باید کمتر از ۲ مگابایت باشد.");
    }
    return Promise.all(list.map(fileToAttachment));
  }

  async function createTicket(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setCreating(true);
    try {
      const attachments = await buildAttachments(files);
      const payload: Record<string, unknown> = { category, priority, subject: subject.trim(), body: body.trim(), attachments };
      if (orderId.trim()) payload["orderId"] = orderId.trim();
      const created = await apiRequest<TicketSummary>(base, { method: "POST", body: JSON.stringify(payload) });
      setNotice(`تیکت ${created.ticketNumber} ثبت شد.`);
      setSubject("");
      setBody("");
      setOrderId("");
      setFiles([]);
      await loadList();
      await openTicket(created.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : "ثبت تیکت ناموفق بود.");
    } finally {
      setCreating(false);
    }
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setReplyBusy(true);
    try {
      const attachments = await buildAttachments(replyFiles);
      await apiRequest(`${base}/${selected.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: replyBody.trim(), ...(scope === "admin" ? { isInternal } : {}), attachments }),
      });
      setReplyBody("");
      setReplyFiles([]);
      setIsInternal(false);
      await openTicket(selected.id);
      await loadList();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : "ارسال پاسخ ناموفق بود.");
    } finally {
      setReplyBusy(false);
    }
  }

  async function closeTicket() {
    if (!selected) return;
    setError(null);
    try {
      await apiRequest(`${base}/${selected.id}/close`, { method: "POST", body: JSON.stringify({}) });
      await openTicket(selected.id);
      await loadList();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "بستن تیکت ناموفق بود.");
    }
  }

  async function updateAdminTicket() {
    if (!selected) return;
    setError(null);
    try {
      await apiRequest(`${base}/${selected.id}`, { method: "PATCH", body: JSON.stringify({ status: adminStatus, priority: adminPriority }) });
      await openTicket(selected.id);
      await loadList();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "به‌روزرسانی تیکت ناموفق بود.");
    }
  }

  function pickFiles(input: HTMLInputElement | null, target: "create" | "reply") {
    const list = input?.files ? Array.from(input.files) : [];
    if (target === "create") setFiles(list);
    else setReplyFiles(list);
  }

  const canCreate = scope !== "admin";

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow={eyebrow} title={title} description={description} />
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {canCreate && (
        <form className={styles.panel} onSubmit={createTicket}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>ثبت تیکت جدید</h2>
              <p className={styles.panelSubtitle}>موضوع را دقیق بنویسید تا کارشناسان سریع‌تر پاسخ دهند.</p>
            </div>
          </div>
          <div className={styles.formGrid}>
            <Field label="دسته‌بندی" htmlFor="ticket-category">
              <Select id="ticket-category" value={category} onChange={(event) => setCategory(event.target.value)}>
                {Object.entries(TICKET_CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </Field>
            <Field label="اولویت" htmlFor="ticket-priority">
              <Select id="ticket-priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
                {Object.entries(TICKET_PRIORITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </Field>
            <Field label="موضوع" htmlFor="ticket-subject">
              <Input id="ticket-subject" value={subject} maxLength={200} required onChange={(event) => setSubject(event.target.value)} />
            </Field>
            <Field label="شناسه سفارش (اختیاری)" htmlFor="ticket-order" hint="برای تیکت مرتبط با سفارش">
              <Input id="ticket-order" dir="ltr" value={orderId} onChange={(event) => setOrderId(event.target.value)} />
            </Field>
          </div>
          <Field label="توضیحات" htmlFor="ticket-body">
            <Textarea id="ticket-body" rows={4} maxLength={5000} required value={body} onChange={(event) => setBody(event.target.value)} />
          </Field>
          <Field label="پیوست فایل (اختیاری)" htmlFor="ticket-files" hint="حداکثر ۳ فایل، هر کدام تا ۲ مگابایت (تصویر، PDF یا متن)">
            <Input id="ticket-files" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain" onChange={(event) => pickFiles(event.currentTarget, "create")} />
          </Field>
          <div className={styles.actionRow}>
            <Button type="submit" disabled={creating}>{creating ? "در حال ثبت..." : "ثبت تیکت"}</Button>
          </div>
        </form>
      )}

      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>فهرست تیکت‌ها</h2>
            <p className={styles.panelSubtitle}>{toPersianDigits(tickets.length)} تیکت</p>
          </div>
          <div className={styles.actionRow}>
            {scope === "admin" && (
              <Select aria-label="نوع تیکت" value={audienceFilter} onChange={(event) => setAudienceFilter(event.target.value)}>
                <option value="">همه</option>
                <option value="BUYER">خریدار</option>
                <option value="SELLER">فروشنده</option>
              </Select>
            )}
            <Select aria-label="وضعیت" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">همه وضعیت‌ها</option>
              {Object.entries(TICKET_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </div>
        </div>
        {scope === "admin" && counts.length > 0 && (
          <div className={styles.actionRow}>
            {counts.map((row) => (
              <Badge key={row.status} tone="info">{TICKET_STATUS_LABELS[row.status] ?? row.status}: {toPersianDigits(row.count)}</Badge>
            ))}
          </div>
        )}
        {loading && <LoadingState label="در حال دریافت تیکت‌ها..." />}
        {!loading && tickets.length === 0 && <EmptyState title="تیکتی یافت نشد" description="تیکت جدیدی با این فیلتر وجود ندارد." />}
        <div className={styles.guideList}>
          {tickets.map((ticket) => (
            <button key={ticket.id} type="button" className={styles.listItem} onClick={() => void openTicket(ticket.id)} style={{ textAlign: "start", width: "100%" }}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>{ticket.subject}</strong>
                <StatusBadge status={ticket.status.toLowerCase()} label={TICKET_STATUS_LABELS[ticket.status] ?? ticket.status} />
              </div>
              <span className={styles.listMeta}>
                {ticket.ticketNumber} • {TICKET_CATEGORY_LABELS[ticket.category] ?? ticket.category} • اولویت {TICKET_PRIORITY_LABELS[ticket.priority] ?? ticket.priority} • {formatJalaliDateTime(ticket.updatedAt)}
                {scope === "admin" ? ` • ${ticket.audience === "BUYER" ? "خریدار" : "فروشنده"}` : ""}
              </span>
            </button>
          ))}
        </div>
      </div>

      {(detailLoading || selected) && (
        <div className={styles.panel}>
          {detailLoading && <LoadingState label="در حال دریافت مکالمه..." />}
          {selected && !detailLoading && (
            <>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>{selected.subject}</h2>
                  <p className={styles.panelSubtitle}>{selected.ticketNumber} • {TICKET_CATEGORY_LABELS[selected.category] ?? selected.category} • {formatJalaliDateTime(selected.createdAt)}</p>
                </div>
                <div className={styles.actionRow}>
                  <StatusBadge status={selected.status.toLowerCase()} label={TICKET_STATUS_LABELS[selected.status] ?? selected.status} />
                  {scope !== "admin" && selected.status !== "CLOSED" && (
                    <Button variant="secondary" size="sm" onClick={() => void closeTicket()}>بستن تیکت</Button>
                  )}
                </div>
              </div>

              {scope === "admin" && (
                <div className={styles.formGrid}>
                  <Field label="وضعیت" htmlFor="admin-ticket-status">
                    <Select id="admin-ticket-status" value={adminStatus} onChange={(event) => setAdminStatus(event.target.value)}>
                      {Object.entries(TICKET_STATUS_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="اولویت" htmlFor="admin-ticket-priority">
                    <Select id="admin-ticket-priority" value={adminPriority} onChange={(event) => setAdminPriority(event.target.value)}>
                      {Object.entries(TICKET_PRIORITY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </Select>
                  </Field>
                  <div className={styles.actionRow}>
                    <Button size="sm" onClick={() => void updateAdminTicket()}>ذخیره وضعیت</Button>
                  </div>
                </div>
              )}

              <div className={styles.guideList}>
                {selected.messages.map((message) => (
                  <div key={message.id} className={styles.listItem}>
                    <div className={styles.listHead}>
                      <strong className={styles.listTitle}>
                        {message.authorRole === "BUYER" ? "خریدار" : message.authorRole === "SELLER" ? "فروشنده" : message.authorRole === "SUPPORT" ? "پشتیبانی" : "مدیر"}
                        {message.isInternal ? " (یادداشت داخلی)" : ""}
                      </strong>
                      <span className={styles.listMeta}>{formatJalaliDateTime(message.createdAt)}</span>
                    </div>
                    <p className={styles.listDescription} style={{ whiteSpace: "pre-wrap" }}>{message.body}</p>
                    {message.attachments.length > 0 && (
                      <div className={styles.actionRow}>
                        {message.attachments.map((attachment) => (
                          <button key={attachment.id} type="button" className={styles.cellLink} onClick={() => void downloadTicketAttachment(scope, selected.id, attachment.id, attachment.fileName).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "دریافت فایل ناموفق بود."))}>
                            پیوست: {attachment.fileName}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {selected.status !== "CLOSED" && (
                <form onSubmit={sendReply}>
                  <Field label="پاسخ" htmlFor="ticket-reply">
                    <Textarea id="ticket-reply" rows={3} maxLength={5000} required value={replyBody} onChange={(event) => setReplyBody(event.target.value)} />
                  </Field>
                  <Field label="پیوست پاسخ (اختیاری)" htmlFor="ticket-reply-files">
                    <Input id="ticket-reply-files" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain" onChange={(event) => pickFiles(event.currentTarget, "reply")} />
                  </Field>
                  {scope === "admin" && (
                    <label style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
                      <input type="checkbox" checked={isInternal} onChange={(event) => setIsInternal(event.target.checked)} />
                      یادداشت داخلی (برای کاربر نمایش داده نمی‌شود)
                    </label>
                  )}
                  <div className={styles.actionRow}>
                    <Button type="submit" disabled={replyBusy}>{replyBusy ? "در حال ارسال..." : "ارسال پاسخ"}</Button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
