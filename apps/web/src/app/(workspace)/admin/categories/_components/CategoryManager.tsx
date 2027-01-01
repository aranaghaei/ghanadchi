"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { ConfirmDialog } from "@/components/ui/Overlay";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { apiRequest } from "@/lib/api/client";
import { toPersianDigits } from "@/lib/format/persian";
import { revalidateCategoriesCache } from "../actions";
import styles from "./CategoryManager.module.css";

type Category = {
  id: string;
  parentId: string | null;
  name: string;
  nameEn: string | null;
  slug: string;
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  iconKey: string | null;
  imageKey: string | null;
  sortOrder: number;
  isActive: boolean;
  _count: { products: number; children: number };
  children: Category[];
};

type CategoryForm = {
  name: string;
  nameEn: string;
  slug: string;
  parentId: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  iconKey: string;
  imageKey: string;
  sortOrder: string;
  isActive: boolean;
};

const emptyForm: CategoryForm = {
  name: "", nameEn: "", slug: "", parentId: "", description: "",
  seoTitle: "", seoDescription: "", iconKey: "", imageKey: "",
  sortOrder: "0", isActive: true,
};

function toForm(category: Category): CategoryForm {
  return {
    name: category.name,
    nameEn: category.nameEn ?? "",
    slug: category.slug,
    parentId: category.parentId ?? "",
    description: category.description ?? "",
    seoTitle: category.seoTitle ?? "",
    seoDescription: category.seoDescription ?? "",
    iconKey: category.iconKey ?? "",
    imageKey: category.imageKey ?? "",
    sortOrder: String(category.sortOrder),
    isActive: category.isActive,
  };
}

function toPayload(form: CategoryForm) {
  return {
    name: form.name.trim(),
    nameEn: form.nameEn.trim() || null,
    slug: form.slug.trim().toLowerCase(),
    parentId: form.parentId || null,
    description: form.description.trim() || null,
    seoTitle: form.seoTitle.trim() || null,
    seoDescription: form.seoDescription.trim() || null,
    iconKey: form.iconKey.trim() || null,
    imageKey: form.imageKey.trim() || null,
    sortOrder: Number(form.sortOrder),
    isActive: form.isActive,
  };
}

function flatten(items: Category[]): Category[] {
  return items.flatMap((item) => [item, ...flatten(item.children ?? [])]);
}

function descendantsOf(category: Category): Set<string> {
  const ids = new Set<string>([category.id]);
  const visit = (item: Category) => {
    for (const child of item.children ?? []) {
      ids.add(child.id);
      visit(child);
    }
  };
  visit(category);
  return ids;
}

export function CategoryManager() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [editing, setEditing] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const { notify } = useToast();

  const flat = useMemo(() => flatten(categories), [categories]);
  const forbiddenParentIds = useMemo(() => editing ? descendantsOf(editing) : new Set<string>(), [editing]);

  const refresh = useCallback(async () => {
    const result = await apiRequest<Category[]>("/admin/categories?includeInactive=true");
    setCategories(result);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await apiRequest<Category[]>("/admin/categories?includeInactive=true");
        if (active) setCategories(result);
      } catch {
        if (active) setError("دریافت دسته‌بندی‌ها ناموفق بود. نشست مدیر و اتصال API را بررسی کنید.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  function startCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setNotice("");
  }

  function startEdit(category: Category) {
    setEditing(category);
    setForm(toForm(category));
    setError("");
    setNotice("");
  }

  function change<K extends keyof CategoryForm>(key: K, value: CategoryForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = toPayload(form);
      if (!payload.name || !payload.slug) throw new Error("نام و Slug دسته‌بندی الزامی است.");
      if (!Number.isInteger(payload.sortOrder) || payload.sortOrder < 0 || payload.sortOrder > 100000) {
        throw new Error("ترتیب نمایش باید عدد صحیح بین ۰ تا ۱۰۰۰۰۰ باشد.");
      }
      if (editing) {
        await apiRequest(`/admin/categories/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        setNotice("تمام مشخصات دسته‌بندی با موفقیت به‌روزرسانی شد.");
        notify("مشخصات دسته‌بندی به‌روزرسانی شد.", "success");
      } else {
        await apiRequest("/admin/categories", { method: "POST", body: JSON.stringify(payload) });
        setNotice("دسته‌بندی با موفقیت ایجاد شد.");
        notify("دسته‌بندی جدید ایجاد شد.", "success");
      }
      setEditing(null);
      setForm(emptyForm);
      await revalidateCategoriesCache().catch(() => false);
      await refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "ذخیره دسته‌بندی ناموفق بود.";
      setError(message);
      notify(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(category: Category) {
    setBusy(true); setError(""); setNotice("");
    try {
      await apiRequest(`/admin/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify(toPayload(toForm({ ...category, isActive: !category.isActive }))),
      });
      await revalidateCategoriesCache().catch(() => false);
      await refresh();
      const message = `دسته «${category.name}» ${category.isActive ? "غیرفعال" : "فعال"} شد.`;
      setNotice(message);
      notify(message, "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "تغییر وضعیت دسته‌بندی ناموفق بود.";
      setError(message);
      notify(message, "error");
    } finally { setBusy(false); }
  }

  async function remove(category: Category) {
    setBusy(true); setError(""); setNotice("");
    try {
      await apiRequest(`/admin/categories/${category.id}`, { method: "DELETE" });
      await revalidateCategoriesCache().catch(() => false);
      await refresh();
      const message = `دسته «${category.name}» حذف شد.`;
      setNotice(message);
      notify(message, "success");
      setDeleteTarget(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "حذف دسته‌بندی ناموفق بود.";
      setError(message);
      notify(message, "error");
    } finally { setBusy(false); }
  }

  return (
    <section className={styles.manager}>
      <div className={styles.managerTop}>
        <div>
          <strong className={styles.managerTitle}>مدیریت کاتالوگ</strong>
          <small className={styles.managerSubtitle}>ایجاد، ویرایش، جابه‌جایی، مرتب‌سازی و انتشار دسته‌ها</small>
        </div>
        <Button size="sm" variant="secondary" onClick={startCreate} disabled={busy}>دسته جدید</Button>
      </div>

      <form onSubmit={submit} className={styles.form}>
        <h2 className={styles.formHeading}>{editing ? `ویرایش دسته: ${editing.name}` : "افزودن دسته‌بندی"}</h2>
        <div className={styles.formGrid}>
          <Field label="نام فارسی" htmlFor="cat-name" required>
            <Input id="cat-name" required minLength={2} maxLength={160} value={form.name} onChange={(e) => change("name", e.target.value)} />
          </Field>
          <Field label="نام انگلیسی" htmlFor="cat-name-en">
            <Input id="cat-name-en" maxLength={160} value={form.nameEn} onChange={(e) => change("nameEn", e.target.value)} />
          </Field>
          <Field label="Slug یکتا" htmlFor="cat-slug" required hint="تنها حروف لاتین، اعداد و خط تیره">
            <Input id="cat-slug" required minLength={2} maxLength={180} dir="ltr" pattern="[a-zA-Z0-9-]+" value={form.slug} onChange={(e) => change("slug", e.target.value)} />
          </Field>
          <Field label="دسته والد" htmlFor="cat-parent">
            <Select id="cat-parent" value={form.parentId} onChange={(e) => change("parentId", e.target.value)}>
              <option value="">بدون والد (دسته اصلی)</option>
              {flat.filter((item) => !forbiddenParentIds.has(item.id)).map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.slug}</option>
              ))}
            </Select>
          </Field>
          <Field label="توضیحات" htmlFor="cat-description" className={styles.formFull}>
            <Textarea id="cat-description" rows={3} maxLength={5000} value={form.description} onChange={(e) => change("description", e.target.value)} />
          </Field>
          <Field label="عنوان SEO" htmlFor="cat-seo-title">
            <Input id="cat-seo-title" maxLength={200} value={form.seoTitle} onChange={(e) => change("seoTitle", e.target.value)} />
          </Field>
          <Field label="توضیحات SEO" htmlFor="cat-seo-description">
            <Textarea id="cat-seo-description" rows={2} maxLength={320} value={form.seoDescription} onChange={(e) => change("seoDescription", e.target.value)} />
          </Field>
          <Field label="کلید آیکون" htmlFor="cat-icon">
            <Input id="cat-icon" dir="ltr" maxLength={500} value={form.iconKey} onChange={(e) => change("iconKey", e.target.value)} />
          </Field>
          <Field label="کلید تصویر" htmlFor="cat-image">
            <Input id="cat-image" dir="ltr" maxLength={500} value={form.imageKey} onChange={(e) => change("imageKey", e.target.value)} />
          </Field>
          <Field label="ترتیب نمایش" htmlFor="cat-sort" hint="عدد صحیح بین ۰ تا ۱۰۰۰۰۰">
            <Input id="cat-sort" type="number" min="0" max="100000" step="1" value={form.sortOrder} onChange={(e) => change("sortOrder", e.target.value)} />
          </Field>
          <label className={styles.checkboxLabel}>
            <Input type="checkbox" checked={form.isActive} onChange={(e) => change("isActive", e.target.checked)} />
            فعال و قابل نمایش در کاتالوگ
          </label>
        </div>
        <div className={styles.formActions}>
          <Button type="submit" variant="admin" loading={busy}>
            {editing ? "ذخیره تغییرات" : "ایجاد دسته‌بندی"}
          </Button>
          {editing && <Button type="button" variant="secondary" disabled={busy} onClick={startCreate}>لغو ویرایش</Button>}
        </div>
      </form>

      {error && <Alert tone="danger" title="عملیات ناموفق بود">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className={styles.tree}>
        <h2 className={styles.treeHeading}>ساختار دسته‌بندی‌ها ({toPersianDigits(flat.length)})</h2>
        {loading && <Skeleton lines={4} label="در حال بارگذاری ساختار دسته‌ها..." />}
        {!loading && error && categories.length === 0 && <ErrorState description={error} />}
        {!loading && !error && categories.length === 0 && <EmptyState title="هنوز دسته‌ای دریافت نشده است" />}
        {categories.map((item) => (
          <CategoryRow
            key={item.id}
            category={item}
            depth={0}
            busy={busy}
            onEdit={startEdit}
            onToggle={toggle}
            onRemove={setDeleteTarget}
          />
        ))}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={`حذف دسته «${deleteTarget?.name ?? ""}»`}
        description="این عملیات قابل بازگشت نیست و تنها برای دسته‌های خالی امکان‌پذیر است."
        confirmLabel="حذف دسته"
        destructive
        loading={busy}
        onConfirm={() => { if (deleteTarget) void remove(deleteTarget); }}
        onClose={() => { if (!busy) setDeleteTarget(null); }}
      />
    </section>
  );
}

function CategoryRow({ category, depth, busy, onEdit, onToggle, onRemove }: {
  category: Category; depth: number; busy: boolean;
  onEdit: (category: Category) => void;
  onToggle: (category: Category) => void;
  onRemove: (category: Category) => void;
}) {
  const canRemove = category._count.children === 0 && category._count.products === 0;
  return (
    <div className={styles.row} style={{ marginInlineStart: `${depth * 1.25}rem` }}>
      <div className={styles.rowHead}>
        <div>
          <strong className={styles.rowName}>{category.name}</strong>
          <div className={styles.rowMeta}>
            <StatusBadge status={category.isActive ? "active" : "inactive"} label={category.isActive ? "فعال" : "غیرفعال"} />
            <span className={styles.rowSlug}>{category.slug}</span>
            <span>ترتیب {toPersianDigits(category.sortOrder)}</span>
            <span>{toPersianDigits(category._count.products)} محصول</span>
            <span>{toPersianDigits(category._count.children)} زیر‌دسته</span>
          </div>
        </div>
        <div className={styles.rowActions}>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onEdit(category)}>ویرایش کامل</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onToggle(category)}>
            {category.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busy || !canRemove}
            onClick={() => onRemove(category)}
          >
            حذف
          </Button>
        </div>
      </div>
      {category.children?.map((child) => (
        <CategoryRow key={child.id} category={child} depth={depth + 1} busy={busy} onEdit={onEdit} onToggle={onToggle} onRemove={onRemove} />
      ))}
    </div>
  );
}
