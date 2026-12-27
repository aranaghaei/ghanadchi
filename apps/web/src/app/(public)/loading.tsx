import { LoadingState } from "@/components/ui/Feedback";

export default function PublicLoading() {
  return (
    <div style={{ maxWidth: "var(--container-max)", marginInline: "auto", padding: "var(--space-10) var(--space-4)" }}>
      <LoadingState label="در حال بارگذاری صفحه..." />
    </div>
  );
}
