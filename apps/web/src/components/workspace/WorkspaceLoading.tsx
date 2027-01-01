import { Skeleton, SkeletonTable } from "@/components/ui/Feedback";

/** Shared loading skeleton for buyer, seller and admin workspaces. */
export function WorkspaceLoading() {
  return (
    <div className="pageEnter" style={{ display: "grid", gap: "var(--space-5)" }} role="status" aria-label="در حال بارگذاری صفحه" aria-live="polite">
      <div style={{ display: "grid", gap: "var(--space-3)", maxWidth: "34rem", paddingBlockEnd: "var(--space-4)", borderBottom: "1px solid var(--border)" }}>
        <Skeleton lines={1} label="در حال بارگذاری عنوان" />
        <span className="sr-only">در حال بارگذاری</span>
      </div>
      <div style={{ display: "grid", gap: "var(--space-3)", gridTemplateColumns: "repeat(auto-fit, minmax(min(11rem, 100%), 1fr))" }} aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} style={{ padding: "var(--space-4)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", background: "var(--surface)" }}>
            <Skeleton lines={2} label="در حال بارگذاری شاخص" />
          </div>
        ))}
      </div>
      <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", background: "var(--surface)" }}>
        <SkeletonTable rows={5} columns={4} />
      </div>
    </div>
  );
}
