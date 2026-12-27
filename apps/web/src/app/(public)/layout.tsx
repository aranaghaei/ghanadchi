import type { ReactNode } from "react";
import { PublicShell } from "@/components/layout/Shells";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
