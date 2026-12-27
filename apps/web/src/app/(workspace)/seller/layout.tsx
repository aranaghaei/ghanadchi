import type { ReactNode } from "react";
import { ProtectedWorkspace } from "@/components/auth/ProtectedWorkspace";

export default function SellerLayout({ children }: { children: ReactNode }) {
  return <ProtectedWorkspace workspace="seller">{children}</ProtectedWorkspace>;
}
