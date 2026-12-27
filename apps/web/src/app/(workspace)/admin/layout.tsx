import type { ReactNode } from "react";
import { ProtectedWorkspace } from "@/components/auth/ProtectedWorkspace";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ProtectedWorkspace workspace="admin">{children}</ProtectedWorkspace>;
}
