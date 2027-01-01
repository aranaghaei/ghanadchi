import { Skeleton } from "@/components/ui/Feedback";
import ui from "@/components/ui/ui.module.css";

export default function AuthLoading() {
  return (
    <div className="pageEnter" style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: "var(--space-8) var(--gutter)" }}>
      <div className={ui.stateBox} style={{ width: "min(100%, 30rem)" }} role="status" aria-label="در حال بارگذاری فرم" aria-live="polite">
        <Skeleton lines={4} label="در حال بارگذاری فرم" />
      </div>
    </div>
  );
}
