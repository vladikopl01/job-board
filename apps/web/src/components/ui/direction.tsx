"use client";

import { createContext, useContext, type ReactNode } from "react";

type Direction = "ltr" | "rtl";
const DirectionContext = createContext<Direction>("ltr");

function DirectionProvider({
  direction = "ltr",
  children,
}: {
  direction?: Direction | undefined;
  children?: ReactNode;
}) {
  return <DirectionContext value={direction}>{children}</DirectionContext>;
}

function useDirection() {
  return useContext(DirectionContext);
}

export { DirectionProvider, useDirection };
