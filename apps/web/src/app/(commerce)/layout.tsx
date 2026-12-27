import type { ReactNode } from "react";
import { CommerceShell } from "@/components/layout/Shells";

export default function CommerceLayout({ children }: { children: ReactNode }) {
  return <CommerceShell>{children}</CommerceShell>;
}
