"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState, type BadgeTone } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { ConfirmDialog, Modal } from "@/components/ui/Overlay";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api/client";
import {
  deactivateSellerOffer, deleteSellerProductImage, listSellerCategories, listSellerProducts,
  saveSellerProductAttributes, setPrimarySellerProductImage, submitSellerOffer, updateSellerOffer,
  uploadSellerProductImage, withdrawSellerOffer,
  type SellerAttribute, type SellerCategoryNode, type SellerOffer, type SellerProductUpdateInput,
} from "@/lib/api/seller";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import { ProductEditorForm } from "./SellerTools";
import ws from "@/components/workspace/workspace.module.css";
import styles from "./seller.module.css";

const PRODUCT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: "پیش‌نویس", tone: "neutral" },
  PENDING_REVIEW: { label: "در انتظار تأیید", tone: "warning" },
  ACTIVE: { label: "تأییدشده و فعال", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
  ARCHIVED: { label: "غیرفعال", tone: "neutral" },
};
const OFFER_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: "پیش‌نویس", tone: "neutral" },
  ACTIVE: { label: "فعال", tone: "success" },
  PAUSED: { label: "متوقف", tone: "warning" },
  OUT_OF_STOCK: { label: "ناموجود", tone: "warning" },
  REJECTED: { label: "ردشده", tone: "danger" },
  ARCHIVED: { label: "غیرفعال", tone: "danger" },
};
const UNIT_LABELS: Record<string, string> = {
  PIECE: "عدد", KILOGRAM: "کیلوگرم", GRAM: "گرم", TON: "تن", LITER: "لیتر", MILLILITER: "میلی‌لیتر",
  BOX: "جعبه", PACK: "بسته", BAG: "کیسه", CARTON: "کارتن", SET: "مجموعه", OTHER: "سایر",
};
const UNIT_OPTIONS = ["PIECE", "KILOGRAM", "GRAM", "TON", "LITER", "MILLILITER", "BOX", "PACK", "BAG", "CARTON", "SET", "OTHER"] as const;

function rialToToman(value: string | null): number {
  if (!value) return 0;
  try { return Number(BigInt(value) / 10n); } catch { return 0; }
}

function flattenCategories(nodes: SellerCategoryNode[]): SellerCategoryNode[] {
  const out: SellerCategoryNode[] = [];
  const walk = (list: SellerCategoryNode[]) => list.forEach((node) => { out.push(node); if (node.children?.length) walk(node.children); });
  walk(nodes);
  return out;
}

type PendingConfirm = { offer: SellerOffer; action: "submit" | "withdraw" | "deactivate" };

export function SellerProductManager() {
  const { notify } = useToast();
  const [offers, setOffers] = useState<SellerOffer[]>([]);
  const [categories, setCategories] = useState<SellerCategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<SellerOffer | null>(null);
  const [mediaTarget, setMediaTarget] = useState<SellerOffer | null>(null);
  const [attrTarget, setAttrTarget] = useState<SellerOffer | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [productRes, categoryRes] = await Promise.all([listSellerProducts(), listSellerCategories()]);
      setOffers(productRes.items ?? []);
      setCategories(Array.isArray(categoryRes) ? flattenCategories(categoryRes) : []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت کالاها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const runAction = async () => {
    if (!confirm) return;
    const { offer, action } = confirm;
    setBusyId(offer.id);
    try {
      const result = action === "submit" ? await submitSellerOffer(offer.id)
        : action === "withdraw" ? await withdrawSellerOffer(offer.id)
        : await deactivateSellerOffer(offer.id);
      notify(result.message, "success");
      setConfirm(null);
      await load();
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "عملیات ناموفق بود.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const counts = {
    total: offers.length,
    pending: offers.filter((o) => o.product.status === "PENDING_REVIEW").length,
    active: offers.filter((o) => o.product.status === "ACTIVE" && o.status === "ACTIVE").length,
    inactive: offers.filter((o) => o.product.status === "ARCHIVED" || o.status === "ARCHIVED").length,
  };

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · کاتالوگ"
        title="مدیریت محصولات"
        description="ثبت، ویرایش، تصاویر، ویژگی‌ها، قیمت و وضعیت تأیید کالاهای فروشگاه شما از دیتابیس واقعی."
        action={
          <div className={styles.row}>
            <Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void load(); }}>به‌روزرسانی</Button>
            <Button size="sm" onClick={() => setShowCreate((v) => !v)}>{showCreate ? "بستن فرم ثبت" : "ثبت محصول جدید"}</Button>
          </div>
        }
      />

      <section className={styles.grid} aria-label="خلاصه وضعیت کالاها">
        <StatTile label="کل کالاها" value={toPersianDigits(counts.total)} />
        <StatTile label="در انتظار تأیید" value={toPersianDigits(counts.pending)} />
        <StatTile label="فعال و تأییدشده" value={toPersianDigits(counts.active)} />
        <StatTile label="غیرفعال" value={toPersianDigits(counts.inactive)} />
      </section>

      {error && <Alert tone="danger" title="بارگذاری ناموفق">{error}</Alert>}

      {showCreate && <ProductEditorForm onCreated={() => { setShowCreate(false); void load(); }} />}

      {loading && offers.length === 0 && !error && <LoadingState label="در حال دریافت کالاها…" />}
      {!loading && !error && offers.length === 0 && (
        <EmptyState title="کالایی ثبت نشده است" description="برای شروع، نخستین محصول فروشگاه خود را ثبت کنید." />
      )}

      {offers.map((offer) => {
        const status = PRODUCT_STATUS[offer.product.status] ?? { label: offer.product.status, tone: "neutral" as BadgeTone };
        const offerStatus = OFFER_STATUS[offer.status] ?? { label: offer.status, tone: "neutral" as BadgeTone };
        const categoryNames = offer.product.categories.map((c) => c.category.name).join("، ") || "بدون دسته‌بندی";
        const onHand = offer.inventoryLevels.reduce((sum, l) => sum + Number(l.onHandQuantity), 0);
        const reserved = offer.inventoryLevels.reduce((sum, l) => sum + Number(l.reservedQuantity), 0);
        const inactive = offer.product.status === "ARCHIVED" || offer.status === "ARCHIVED";
        return (
          <article key={offer.id} className={styles.card}>
            <div className={styles.cardHead}>
              <div style={{ display: "grid", gap: 4 }}>
                <strong style={{ fontSize: "var(--text-lg)" }}>{offer.product.name}</strong>
                <span className={styles.meta}>دسته: {categoryNames} · واحد: {UNIT_LABELS[offer.product.baseUnit] ?? offer.product.baseUnit}</span>
                <span className={styles.meta}>ثبت: {formatJalaliDateTime(offer.createdAt)}</span>
              </div>
              <div className={styles.badgeRow}>
                <Badge tone={status.tone}>{status.label}</Badge>
                <Badge tone={offerStatus.tone}>{offerStatus.label}</Badge>
              </div>
            </div>

            <div className={styles.row}>
              <span>قیمت: <strong>{offer.unitPrice ? formatToman(rialToToman(offer.unitPrice)) : "تعیین نشده"}</strong></span>
              <span>حداقل سفارش: <strong>{toPersianDigits(offer.minimumQuantity)} {UNIT_LABELS[offer.product.baseUnit] ?? ""}</strong></span>
              <span>آماده‌سازی: <strong>{toPersianDigits(offer.preparationDays)} روز</strong></span>
              <span>موجودی: <strong>{toPersianDigits(onHand)}</strong> (رزرو: {toPersianDigits(reserved)})</span>
              <span>تصاویر: <strong>{toPersianDigits(offer.product.media.length)}</strong> · ویژگی‌ها: <strong>{toPersianDigits(offer.product.attributes.length)}</strong></span>
            </div>

            <div className={styles.row}>
              <Button size="sm" variant="secondary" disabled={inactive} onClick={() => setEditTarget(offer)}>ویرایش و قیمت</Button>
              <Button size="sm" variant="secondary" disabled={inactive} onClick={() => setMediaTarget(offer)}>تصاویر</Button>
              <Button size="sm" variant="secondary" disabled={inactive} onClick={() => setAttrTarget(offer)}>ویژگی‌ها</Button>
              {(offer.product.status === "DRAFT" || offer.product.status === "REJECTED") && (
                <Button size="sm" variant="seller" loading={busyId === offer.id} onClick={() => setConfirm({ offer, action: "submit" })}>ارسال برای تأیید</Button>
              )}
              {offer.product.status === "PENDING_REVIEW" && (
                <Button size="sm" variant="secondary" loading={busyId === offer.id} onClick={() => setConfirm({ offer, action: "withdraw" })}>بازگشت به پیش‌نویس</Button>
              )}
              {!inactive && (
                <Button size="sm" variant="danger" loading={busyId === offer.id} onClick={() => setConfirm({ offer, action: "deactivate" })}>غیرفعال‌سازی</Button>
              )}
            </div>
          </article>
        );
      })}

      {editTarget && (
        <EditOfferModal
          offer={editTarget}
          categories={categories}
          onClose={() => setEditTarget(null)}
          onSaved={async (message) => { notify(message, "success"); setEditTarget(null); await load(); }}
        />
      )}
      {mediaTarget && (
        <MediaModal
          offer={mediaTarget}
          onClose={() => setMediaTarget(null)}
          onChanged={load}
        />
      )}
      {attrTarget && (
        <AttributesModal
          offer={attrTarget}
          onClose={() => setAttrTarget(null)}
          onSaved={async (message) => { notify(message, "success"); setAttrTarget(null); await load(); }}
        />
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.action === "submit" ? "ارسال کالا برای تأیید" : confirm?.action === "withdraw" ? "بازگشت به پیش‌نویس" : "غیرفعال‌سازی کالا"}
        description={confirm?.action === "submit"
          ? `کالای «${confirm.offer.product.name}» برای بررسی مدیریت ارسال می‌شود و تا زمان تأیید در فروشگاه نمایش داده نمی‌شود.`
          : confirm?.action === "withdraw"
            ? "کالا از صف بررسی خارج و به پیش‌نویس بازگردانده می‌شود."
            : `کالای «${confirm?.offer.product.name ?? ""}» از فروش خارج و غیرفعال می‌شود.`}
        confirmLabel={confirm?.action === "submit" ? "ارسال برای تأیید" : confirm?.action === "withdraw" ? "بازگشت به پیش‌نویس" : "غیرفعال‌سازی"}
        destructive={confirm?.action === "deactivate"}
        loading={busyId !== null}
        onConfirm={() => void runAction()}
        onClose={() => { if (!busyId) setConfirm(null); }}
      />
    </main>
  );
}

function EditOfferModal({
  offer, categories, onClose, onSaved,
}: {
  offer: SellerOffer; categories: SellerCategoryNode[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(offer.product.name);
  const [categoryId, setCategoryId] = useState(offer.product.categories.find((c) => c.isPrimary)?.category.id ?? offer.product.categories[0]?.category.id ?? "");
  const [unit, setUnit] = useState(offer.product.baseUnit);
  const [priceToman, setPriceToman] = useState(offer.unitPrice ? String(rialToToman(offer.unitPrice)) : "");
  const [minimumQuantity, setMinimumQuantity] = useState(offer.minimumQuantity);
  const [preparationDays, setPreparationDays] = useState(String(offer.preparationDays));
  const [sku, setSku] = useState(offer.sellerSku ?? offer.product.variants[0]?.sku ?? "");
  const [shortDescription, setShortDescription] = useState(offer.product.shortDescription ?? "");
  const [description, setDescription] = useState(offer.product.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 3) return setError("نام کالا باید حداقل ۳ نویسه باشد.");
    if (!/^\d{1,15}$/.test(priceToman.trim()) || BigInt(priceToman.trim()) <= 0n) return setError("قیمت را به تومان و عدد صحیح وارد کنید.");
    if (!/^\d{1,9}(\.\d{1,3})?$/.test(minimumQuantity.trim()) || Number(minimumQuantity) <= 0) return setError("حداقل سفارش معتبر نیست.");
    const days = Number(preparationDays);
    if (!Number.isInteger(days) || days < 1 || days > 30) return setError("مدت آماده‌سازی بین ۱ تا ۳۰ روز باشد.");
    const input: SellerProductUpdateInput = {
      name: name.trim(), unit, priceToman: priceToman.trim(), minimumQuantity: minimumQuantity.trim(),
      preparationDays: days, shortDescription: shortDescription.trim(), description: description.trim(), sku: sku.trim(),
      ...(categoryId ? { categoryId } : {}),
    };
    setSaving(true);
    try {
      const result = await updateSellerOffer(offer.id, input);
      onSaved(result.message || "اطلاعات کالا ذخیره شد.");
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "ویرایش کالا ناموفق بود.");
    } finally { setSaving(false); }
  };

  return (
    <Modal open title={`ویرایش کالا · ${offer.product.name}`} onClose={() => { if (!saving) onClose(); }}>
      <form className={styles.modalBody} onSubmit={submit} noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className={ws.formGrid}>
          <Field label="نام کالا" htmlFor="edit-name" required><Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="دسته‌بندی" htmlFor="edit-category"><Select id="edit-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select></Field>
          <Field label="واحد" htmlFor="edit-unit"><Select id="edit-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {UNIT_OPTIONS.map((u) => <option key={u} value={u}>{UNIT_LABELS[u] ?? u}</option>)}
          </Select></Field>
          <Field label="قیمت واحد (تومان)" htmlFor="edit-price" required><Input id="edit-price" inputMode="numeric" value={priceToman} onChange={(e) => setPriceToman(e.target.value)} /></Field>
          <Field label="حداقل سفارش" htmlFor="edit-moq" required><Input id="edit-moq" inputMode="decimal" value={minimumQuantity} onChange={(e) => setMinimumQuantity(e.target.value)} /></Field>
          <Field label="مدت آماده‌سازی (روز)" htmlFor="edit-days" required><Input id="edit-days" type="number" min={1} max={30} value={preparationDays} onChange={(e) => setPreparationDays(e.target.value)} /></Field>
          <Field label="کد کالا (SKU)" htmlFor="edit-sku"><Input id="edit-sku" value={sku} onChange={(e) => setSku(e.target.value)} /></Field>
        </div>
        <Field label="توضیح کوتاه" htmlFor="edit-short"><Input id="edit-short" maxLength={500} value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} /></Field>
        <Field label="توضیحات کامل" htmlFor="edit-desc"><Textarea id="edit-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className={ws.actionRow}>
          <Button type="submit" loading={saving}>ذخیره تغییرات</Button>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>انصراف</Button>
        </div>
      </form>
    </Modal>
  );
}

function MediaModal({ offer, onClose, onChanged }: { offer: SellerOffer; onClose: () => void; onChanged: () => Promise<void> }) {
  const { notify } = useToast();
  const [media, setMedia] = useState(offer.product.media);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    await onChanged();
    const fresh = await listSellerProducts();
    const updated = fresh.items.find((item) => item.id === offer.id);
    if (updated) setMedia(updated.product.media);
  };

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || file.size === 0) return setError("یک فایل تصویر انتخاب کنید.");
    if (file.size > 2 * 1024 * 1024) return setError("حجم تصویر حداکثر ۲ مگابایت باشد.");
    setBusy(true); setError(null);
    try {
      const result = await uploadSellerProductImage(offer.productId, file);
      notify(result.message, "success");
      form.reset();
      await refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "بارگذاری تصویر ناموفق بود.");
    } finally { setBusy(false); }
  };

  const remove = async (mediaId: string) => {
    setBusy(true); setError(null);
    try { await deleteSellerProductImage(offer.productId, mediaId); notify("تصویر حذف شد.", "success"); await refresh(); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "حذف تصویر ناموفق بود."); }
    finally { setBusy(false); }
  };

  const makePrimary = async (mediaId: string) => {
    setBusy(true); setError(null);
    try { await setPrimarySellerProductImage(offer.productId, mediaId); notify("تصویر اصلی تغییر کرد.", "success"); await refresh(); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "تغییر تصویر اصلی ناموفق بود."); }
    finally { setBusy(false); }
  };

  return (
    <Modal open title={`تصاویر کالا · ${offer.product.name}`} onClose={() => { if (!busy) onClose(); }}>
      <div className={styles.modalBody}>
        {error && <Alert tone="danger">{error}</Alert>}
        {media.length === 0 && <Alert tone="info">هنوز تصویری بارگذاری نشده است. برای ارسال کالا به تأیید، حداقل یک تصویر لازم است.</Alert>}
        {media.map((item) => (
          <div key={item.id} className={styles.mediaItem}>
            <div>
              <strong>{item.isPrimary ? "تصویر اصلی" : "تصویر"}</strong>
              <span className={styles.meta}> · شناسه: {item.id.slice(0, 8)} · ترتیب: {toPersianDigits(item.sortOrder)}</span>
            </div>
            <div className={styles.row}>
              {!item.isPrimary && <Button size="sm" variant="secondary" disabled={busy} onClick={() => void makePrimary(item.id)}>تصویر اصلی</Button>}
              <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove(item.id)}>حذف</Button>
            </div>
          </div>
        ))}
        <form onSubmit={upload} className={styles.row} style={{ alignItems: "end" }}>
          <Field label="بارگذاری تصویر جدید (حداکثر ۲ مگابایت، حداکثر ۸ تصویر)" htmlFor="media-file">
            <Input id="media-file" name="file" type="file" accept="image/jpeg,image/png,image/webp" />
          </Field>
          <Button type="submit" size="sm" loading={busy} disabled={media.length >= 8}>بارگذاری</Button>
        </form>
        <div className={ws.actionRow}><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>بستن</Button></div>
      </div>
    </Modal>
  );
}

function AttributesModal({
  offer, onClose, onSaved,
}: { offer: SellerOffer; onClose: () => void; onSaved: (message: string) => void }) {
  const [rows, setRows] = useState<SellerAttribute[]>(
    offer.product.attributes.length > 0
      ? offer.product.attributes.map((a) => ({ name: a.name, value: a.value, unit: a.unit ?? "" }))
      : [{ name: "", value: "", unit: "" }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (index: number, patch: Partial<SellerAttribute>) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const cleaned = rows.filter((r) => r.name.trim() && r.value.trim());
    if (rows.some((r) => (r.name.trim() && !r.value.trim()) || (!r.name.trim() && r.value.trim()))) {
      return setError("هر ویژگی باید هم نام و هم مقدار داشته باشد.");
    }
    if (cleaned.length > 30) return setError("حداکثر ۳۰ ویژگی مجاز است.");
    setSaving(true);
    try {
      const result = await saveSellerProductAttributes(offer.productId, cleaned);
      onSaved(result.message || "ویژگی‌ها ذخیره شد.");
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "ذخیره ویژگی‌ها ناموفق بود.");
    } finally { setSaving(false); }
  };

  return (
    <Modal open title={`ویژگی‌های کالا · ${offer.product.name}`} onClose={() => { if (!saving) onClose(); }}>
      <form className={styles.modalBody} onSubmit={submit} noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        {rows.map((row, index) => (
          <div key={index} className={styles.attrRow}>
            <Field label="نام ویژگی" htmlFor={`attr-name-${index}`}>
              <Input id={`attr-name-${index}`} value={row.name} maxLength={120} onChange={(e) => update(index, { name: e.target.value })} placeholder="مثلاً درصد کاکائو" />
            </Field>
            <Field label="مقدار" htmlFor={`attr-value-${index}`}>
              <Input id={`attr-value-${index}`} value={row.value} maxLength={500} onChange={(e) => update(index, { value: e.target.value })} placeholder="مثلاً ۷۰" />
            </Field>
            <Field label="واحد" htmlFor={`attr-unit-${index}`}>
              <Input id={`attr-unit-${index}`} value={row.unit ?? ""} maxLength={50} onChange={(e) => update(index, { unit: e.target.value })} placeholder="٪" />
            </Field>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>حذف</Button>
          </div>
        ))}
        <div className={ws.actionRow}>
          <Button type="button" size="sm" variant="secondary" disabled={saving || rows.length >= 30} onClick={() => setRows((current) => [...current, { name: "", value: "", unit: "" }])}>افزودن ویژگی</Button>
        </div>
        <div className={ws.actionRow}>
          <Button type="submit" loading={saving}>ذخیره ویژگی‌ها</Button>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>انصراف</Button>
        </div>
      </form>
    </Modal>
  );
}
