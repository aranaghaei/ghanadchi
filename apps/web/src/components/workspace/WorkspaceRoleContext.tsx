"use client";

import { createContext, useContext } from "react";

export type WorkspaceRole = "buyer" | "seller" | "admin";

export const WorkspaceRoleContext = createContext<WorkspaceRole | null>(null);

/** Exposes the active back-office role to shared workspace compositions. */
export function useWorkspaceRole(): WorkspaceRole {
  return useContext(WorkspaceRoleContext) ?? "buyer";
}
