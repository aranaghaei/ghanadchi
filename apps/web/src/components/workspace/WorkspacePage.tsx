"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { BarChart } from "@/components/ui/Chart";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/Feedback";
import { Alert, DemoNotice } from "@/components/ui/Surface";
import type { AlertTone } from "@/components/ui/Surface";
import { DEMO_NOTICE, toPersianDigits } from "@/lib/format/persian";
import { useWorkspaceRole } from "./WorkspaceRoleContext";
import styles from "./workspace.module.css";

export type WorkspaceCell =
  | string
  | { status: string; label: string }
  | { href: string; label: string };

export type WorkspacePanel =
  | {
      kind: "table";
      title: string;
      subtitle?: string | undefined;
      columns: string[];
      rows: WorkspaceCell[][];
      loading?: boolean | undefined;
      error?: string | undefined;
    }
  | {
      kind: "detail";
      title: string;
      subtitle?: string | undefined;
      rows: Array<{ label: string; value: string }>;
    }
  | {
      kind: "list";
      title: string;
      subtitle?: string | undefined;
      items: Array<{
        title: string;
        meta?: string | undefined;
        description?: string | undefined;
        badge?: { status: string; label: string } | undefined;
        href?: string | undefined;
      }>;
    }
  | {
      kind: "guide";
      title: string;
      subtitle?: string | undefined;
      items: string[];
      links?: Array<{ label: string; href: string }> | undefined;
    }
  | {
      kind: "chart";
      title: string;
      subtitle?: string | undefined;
      rows: Array<{ label: string; value: number; display: string }>;
      loading?: boolean | undefined;
      error?: string | undefined;
      footnote?: string | undefined;
    }
  | {
      kind: "steps";
      title: string;
      subtitle?: string | undefined;
      items: Array<{ title: string; description: string }>;
    };

export interface WorkspaceBlueprint {
  eyebrow: string;
  title: string;
  description: string;
  action?: { label: string; href: string } | undefined;
  metrics?: Array<{ label: string; value: string; detail?: string | undefined }> | undefined;
  notice?: { tone: AlertTone; title: string; body: string } | undefined;
  panels: WorkspacePanel[];
  sidebar?: WorkspacePanel[] | undefined;
  demoText?: string | undefined;
  demoNotice?: boolean | undefined;
}

function cellText(cell: WorkspaceCell): string {
  if (typeof cell === "string") return cell;
  return cell.label;
}

function renderCell(cell: WorkspaceCell) {
  if (typeof cell === "string") return cell;
  if ("status" in cell) return <StatusBadge status={cell.status} label={cell.label} />;
  return (
    <Link href={cell.href} className={styles.cellLink}>
      {cell.label}
    </Link>
  );
}

interface WorkspaceTableRow {
  key: string;
  cells: WorkspaceCell[];
}

function TablePanel({
  panel,
  index,
  compactByDefault,
  demo,
}: {
  panel: Extract<WorkspacePanel, { kind: "table" }>;
  index: string;
  compactByDefault: boolean;
  demo: boolean;
}) {
  const [compact, setCompact] = useState(compactByDefault);
  const rows: WorkspaceTableRow[] = panel.rows.map((cells, rowIndex) => ({ key: `${index}-${rowIndex}`, cells }));
  const columns: Array<TableColumn<WorkspaceTableRow>> = panel.columns.map((header, columnIndex) => ({
    id: String(columnIndex),
    header,
    cell: (row) => renderCell(row.cells[columnIndex] ?? ""),
    sortValue: (row) => cellText(row.cells[columnIndex] ?? ""),
  }));

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelHeading}>
          <span className={styles.panelIndex}>{index}</span>
          <div>
            <h2 className={styles.panelTitle}>{panel.title}</h2>
            {panel.subtitle && <p className={styles.panelSubtitle}>{panel.subtitle}</p>}
          </div>
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.key}
        caption={panel.title}
        searchText={(row) => row.cells.map(cellText).join(" ")}
        searchPlaceholder={`فیلتر سریع: ${panel.title}`}
        compact={compact}
        onCompactChange={setCompact}
        pageSize={compactByDefault ? 10 : 8}
        loading={panel.loading}
        error={panel.error}
        demo={demo}
      />
    </section>
  );
}

function PanelView({
  panel,
  index,
  compactByDefault,
  demo,
}: {
  panel: WorkspacePanel;
  index: string;
  compactByDefault: boolean;
  demo: boolean;
}) {
  const header = (
    <div className={styles.panelHeader}>
      <div className={styles.panelHeading}>
        <span className={styles.panelIndex}>{index}</span>
        <div>
          <h2 className={styles.panelTitle}>{panel.title}</h2>
          {panel.subtitle && <p className={styles.panelSubtitle}>{panel.subtitle}</p>}
        </div>
      </div>
    </div>
  );

  if (panel.kind === "table") {
    return <TablePanel panel={panel} index={index} compactByDefault={compactByDefault} demo={demo} />;
  }

  if (panel.kind === "detail") {
    return (
      <section className={styles.panel}>
        {header}
        <div className={styles.detailList}>
          {panel.rows.map((row) => (
            <div key={row.label} className={styles.detailRow}>
              <span className={styles.detailLabel}>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (panel.kind === "list") {
    return (
      <section className={styles.panel}>
        {header}
        <div className={styles.stack}>
          {panel.items.map((item) => (
            <article key={item.title} className={styles.listItem}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>
                  {item.href ? (
                    <Link href={item.href} className={styles.cellLink}>{item.title}</Link>
                  ) : item.title}
                </strong>
                {item.badge && <StatusBadge status={item.badge.status} label={item.badge.label} />}
              </div>
              {item.meta && <p className={styles.listMeta}>{item.meta}</p>}
              {item.description && <p className={styles.listDescription}>{item.description}</p>}
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (panel.kind === "guide") {
    return (
      <section className={styles.panel}>
        {header}
        <ul className={styles.guideList}>
          {panel.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
        {panel.links && panel.links.length > 0 && (
          <div className={styles.quickLinks}>
            {panel.links.map((link) => (
              <Link key={link.href} href={link.href} className={styles.quickLink}>{link.label}</Link>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (panel.kind === "chart") {
    return (
      <section className={styles.panel}>
        {header}
        <BarChart
          data={panel.rows}
          demo={demo}
          loading={panel.loading}
          error={panel.error}
          footnote={panel.footnote}
        />
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      {header}
      <div className={styles.stack}>
        {panel.items.map((item, stepIndex) => (
          <div key={item.title} className={styles.stepItem}>
            <span className={styles.stepNumber} aria-hidden="true">
              {toPersianDigits(String(stepIndex + 1).padStart(2, "0"))}
            </span>
            <div>
              <strong className={styles.listTitle}>{item.title}</strong>
              <p className={styles.listDescription}>{item.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function MetricsStrip({ metrics, role }: { metrics: NonNullable<WorkspaceBlueprint["metrics"]>; role: "buyer" | "seller" | "admin" }) {
  if (metrics.length === 0) return null;

  if (role === "admin") {
    return (
      <div className={styles.controlStrip}>
        {metrics.map((metric) => (
          <div key={metric.label} className={styles.controlCell}>
            <span className={styles.controlLabel}>{metric.label}</span>
            <strong className={styles.controlValue}>{metric.value}</strong>
            {metric.detail && <span className={styles.controlDetail}>{metric.detail}</span>}
          </div>
        ))}
      </div>
    );
  }

  if (role === "seller") {
    return (
      <div className={styles.performance}>
        {metrics.map((metric, index) => (
          <div key={metric.label} className={[styles.performanceCard, index === 0 ? styles.performanceCardLead : ""].filter(Boolean).join(" ")}>
            <span className={styles.performanceLabel}>{metric.label}</span>
            <strong className={styles.performanceValue}>{metric.value}</strong>
            {metric.detail && <span className={styles.performanceDetail}>{metric.detail}</span>}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.ledger}>
      {metrics.map((metric) => (
        <div key={metric.label} className={styles.ledgerCell}>
          <span className={styles.ledgerLabel}>{metric.label}</span>
          <strong className={styles.ledgerValue}>{metric.value}</strong>
          {metric.detail && <span className={styles.ledgerDetail}>{metric.detail}</span>}
        </div>
      ))}
    </div>
  );
}

export function WorkspacePage({
  blueprint,
  children,
}: {
  blueprint: WorkspaceBlueprint;
  children?: ReactNode | undefined;
}) {
  const role = useWorkspaceRole();
  const compactByDefault = role === "admin";
  const totalPanels = blueprint.panels.length;
  const demo = blueprint.demoNotice !== false;

  return (
    <div className={`${styles.root} pageEnter`} data-role={role}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>{blueprint.eyebrow}</span>
          <h1 className={styles.title}>{blueprint.title}</h1>
          <p className={styles.description}>{blueprint.description}</p>
        </div>
        {blueprint.action && (
          <Link href={blueprint.action.href} className={buttonClasses("secondary", "sm")}>
            {blueprint.action.label}
          </Link>
        )}
      </header>

      {blueprint.metrics && <MetricsStrip metrics={blueprint.metrics} role={role} />}

      <div className={styles.stack}>
        {blueprint.demoNotice !== false && <DemoNotice text={blueprint.demoText ?? DEMO_NOTICE} />}
        {blueprint.notice && (
          <Alert tone={blueprint.notice.tone} title={blueprint.notice.title}>{blueprint.notice.body}</Alert>
        )}
        {children}
      </div>

      <div className={blueprint.sidebar ? styles.split : styles.stack} style={{ marginBlockStart: "var(--space-6)" }}>
        <div className={styles.stack}>
          {blueprint.panels.map((panel, index) => (
            <PanelView
              key={`${panel.title}-${index}`}
              panel={panel}
              index={toPersianDigits(String(index + 1).padStart(2, "0"))}
              compactByDefault={compactByDefault}
              demo={demo}
            />
          ))}
        </div>
        {blueprint.sidebar && (
          <div className={styles.stack}>
            {blueprint.sidebar.map((panel, index) => (
              <PanelView
                key={`${panel.title}-${index}`}
                panel={panel}
                index={toPersianDigits(String(totalPanels + index + 1).padStart(2, "0"))}
                compactByDefault={compactByDefault}
                demo={demo}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
