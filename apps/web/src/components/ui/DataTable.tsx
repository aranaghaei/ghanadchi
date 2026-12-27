"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Badge, EmptyState, ErrorState, SkeletonTable } from "./Feedback";
import { SearchField, Select } from "./Form";
import { Pagination } from "./Pagination";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "./data-table.module.css";

export interface TableColumn<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Value used for sorting; falls back to plain text extracted from cell. */
  sortValue?: (row: T) => string | number;
  numeric?: boolean;
}

export interface TableFilterOption {
  value: string;
  label: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  searchText,
  searchPlaceholder = "فیلتر سریع ردیف‌ها...",
  statusOf,
  statusOptions,
  rowActions,
  toolbarActions,
  pageSize = 8,
  compact = false,
  onCompactChange,
  loading = false,
  error,
  onRetry,
  emptyTitle = "رکوردی برای نمایش وجود ندارد",
  emptyDescription = "با تغییر جست‌وجو یا فیلترها تلاش کنید، یا پس از اتصال سرویس دوباره بررسی نمایید.",
  demo = false,
}: {
  columns: Array<TableColumn<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  caption?: string | undefined;
  searchText?: ((row: T) => string) | undefined;
  searchPlaceholder?: string | undefined;
  statusOf?: ((row: T) => string) | undefined;
  statusOptions?: TableFilterOption[] | undefined;
  rowActions?: ((row: T) => ReactNode) | undefined;
  toolbarActions?: ReactNode | undefined;
  pageSize?: number | undefined;
  compact?: boolean | undefined;
  onCompactChange?: ((value: boolean) => void) | undefined;
  loading?: boolean | undefined;
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
  emptyTitle?: string | undefined;
  emptyDescription?: string | undefined;
  demo?: boolean | undefined;
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sortId, setSortId] = useState<string | null>(null);
  const [ascending, setAscending] = useState(true);
  const [compactInternal, setCompactInternal] = useState(compact);
  const [page, setPage] = useState(1);
  const isCompact = onCompactChange ? compact : compactInternal;

  const processed = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("fa-IR");
    const filtered = rows.filter((row) => {
      if (status !== "all" && statusOf && statusOf(row) !== status) return false;
      if (!term || !searchText) return true;
      return searchText(row).toLocaleLowerCase("fa-IR").includes(term);
    });
    if (!sortId) return filtered;
    const column = columns.find((item) => item.id === sortId);
    if (!column) return filtered;
    return [...filtered].sort((a, b) => {
      const left = column.sortValue ? column.sortValue(a) : String(column.cell(a) ?? "");
      const right = column.sortValue ? column.sortValue(b) : String(column.cell(b) ?? "");
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), "fa-IR", { numeric: true });
      return ascending ? result : -result;
    });
  }, [rows, query, status, sortId, ascending, searchText, statusOf, columns]);

  const totalPages = Math.max(1, Math.ceil(processed.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = processed.slice((safePage - 1) * pageSize, safePage * pageSize);
  const hasFilters = Boolean(query.trim()) || status !== "all";

  function toggleSort(id: string) {
    if (sortId === id) setAscending((value) => !value);
    else {
      setSortId(id);
      setAscending(true);
    }
  }

  function toggleCompact() {
    const next = !isCompact;
    if (onCompactChange) onCompactChange(next);
    else setCompactInternal(next);
  }

  return (
    <div className={[styles.wrap, isCompact ? styles.compact : ""].filter(Boolean).join(" ")}>
      {(searchText || statusOptions || toolbarActions || onCompactChange || demo) && (
        <div className={styles.toolbar}>
          <div className={styles.filters}>
            {searchText && (
              <SearchField
                id={`${uid}-search`}
                label={searchPlaceholder}
                placeholder={searchPlaceholder}
                value={query}
                onChange={(value) => { setQuery(value); setPage(1); }}
                onClear={() => { setQuery(""); setPage(1); }}
                className={styles.search}
              />
            )}
            {statusOptions && statusOf && (
              <>
                <label className="sr-only" htmlFor={`${uid}-status`}>فیلتر وضعیت</label>
                <Select
                  id={`${uid}-status`}
                  className={styles.statusSelect}
                  value={status}
                  onChange={(event) => { setStatus(event.target.value); setPage(1); }}
                >
                  <option value="all">همه وضعیت‌ها</option>
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </Select>
              </>
            )}
            {demo && <Badge tone="warning">داده نمونه</Badge>}
          </div>
          <div className={styles.tools}>
            <span>
              {toPersianDigits(processed.length)} از {toPersianDigits(rows.length)} ردیف
            </span>
            <button type="button" onClick={toggleCompact} className={[styles.toggle, isCompact ? styles.toggleActive : ""].filter(Boolean).join(" ")} aria-pressed={isCompact}>
              نمایش متراکم
            </button>
            {toolbarActions && <div className={styles.extraActions}>{toolbarActions}</div>}
          </div>
        </div>
      )}

      {error ? (
        <ErrorState title="بارگذاری جدول ناموفق بود" description={error} action={onRetry ? <button type="button" className={styles.toggle} onClick={onRetry}>تلاش دوباره</button> : undefined} />
      ) : loading ? (
        <SkeletonTable rows={4} columns={Math.min(columns.length, 5)} />
      ) : processed.length === 0 ? (
        <EmptyState
          title={hasFilters ? "ردیفی با این فیلتر یافت نشد" : emptyTitle}
          description={hasFilters ? "جست‌وجو یا فیلتر وضعیت را تغییر دهید." : emptyDescription}
        />
      ) : (
        <>
          <div className={styles.scroll}>
            <table className={styles.table}>
              {caption && <caption className="sr-only">{caption}</caption>}
              <thead>
                <tr>
                  {columns.map((column) => {
                    const isSorted = sortId === column.id;
                    return (
                      <th
                        key={column.id}
                        scope="col"
                        className={column.numeric ? styles.numeric : undefined}
                        aria-sort={isSorted ? (ascending ? "ascending" : "descending") : "none"}
                      >
                        <button
                          type="button"
                          className={[styles.sortButton, isSorted ? styles.sortActive : ""].filter(Boolean).join(" ")}
                          onClick={() => toggleSort(column.id)}
                          aria-label={`مرتب‌سازی بر اساس ${column.header}`}
                        >
                          {column.header}
                          <span className={styles.sortIndicator} aria-hidden="true">
                            {isSorted ? (ascending ? "↑" : "↓") : "↕"}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  {rowActions && <th scope="col" className={styles.numeric}>اقدام</th>}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={rowKey(row)}>
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        data-label={column.header}
                        className={column.numeric ? styles.numeric : undefined}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                    {rowActions && (
                      <td data-label="اقدام" className={styles.numeric}>
                        <div className={styles.rowActions}>{rowActions(row)}</div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className={styles.footer}>
              <span className={styles.footerNote}>
                صفحه {toPersianDigits(safePage)} از {toPersianDigits(totalPages)}
              </span>
              <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} label="صفحه‌بندی جدول" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
