"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Me } from "@/lib/matchesApi";

const CurrentUserContext = createContext<Me | null>(null);

export function CurrentUserProvider({
  me,
  children,
}: {
  me: Me;
  children: ReactNode;
}) {
  return (
    <CurrentUserContext.Provider value={me}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser(): Me {
  const me = useContext(CurrentUserContext);
  if (!me) {
    throw new Error("useCurrentUser must be used within CurrentUserProvider");
  }
  return me;
}
