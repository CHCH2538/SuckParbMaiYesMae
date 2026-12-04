"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Shows `children` on every screen except `path` (the pathname, no query). The Trip layout's Left
 * member banner uses it to stay off the Left member's own Balance screen, which shows its own banner.
 */
export function HiddenOnPath({ path, children }: { path: string; children: ReactNode }) {
  return usePathname() === path ? null : children;
}
