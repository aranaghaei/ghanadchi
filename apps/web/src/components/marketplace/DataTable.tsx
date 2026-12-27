"use client";

import type { ReactNode } from "react";
import {
  DataTable as SharedDataTable,
  type TableColumn,
  type TableFilterOption,
} from "@/components/ui/DataTable";

export type Column<T> = TableColumn<T>;
export type FilterOption = TableFilterOption;

/** Thin compatibility wrapper so all catalog/workbench tables use one engine. */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  caption,
  emptyTitle,
}: {
  columns: Array<Column<T>>;
  rows: T[];
  caption?: string;
  emptyTitle?: string;
}) {
  return (
    <SharedDataTable
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      caption={caption}
      emptyTitle={emptyTitle}
      searchText={undefined}
    />
  );
}

export function FilterableTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = "جست‌وجو در فهرست...",
  searchText,
  statusOf,
  statusOptions,
  actions,
  caption,
}: {
  rows: T[];
  columns: Array<Column<T>>;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  statusOf?: (row: T) => string;
  statusOptions?: FilterOption[];
  actions?: ReactNode;
  caption?: string;
}) {
  return (
    <SharedDataTable
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      caption={caption}
      searchText={searchText}
      searchPlaceholder={searchPlaceholder}
      statusOf={statusOf}
      statusOptions={statusOptions}
      toolbarActions={actions}
      pageSize={12}
    />
  );
}
