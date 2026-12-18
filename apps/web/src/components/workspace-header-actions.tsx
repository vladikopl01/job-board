"use client";

import { createContext, use, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const WorkspaceHeaderActionsContext = createContext<HTMLDivElement | null>(null);

export function WorkspaceHeaderActions({ children }: { children: ReactNode }) {
  const target = use(WorkspaceHeaderActionsContext);
  return target ? createPortal(children, target) : children;
}
