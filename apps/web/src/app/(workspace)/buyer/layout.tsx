import type { ReactNode } from "react";
import { ProtectedWorkspace } from "@/components/auth/ProtectedWorkspace";

export default function BuyerLayout({ children }: { children: ReactNode }) {
  return <ProtectedWorkspace workspace="buyer">{children}</ProtectedWorkspace>;
}
