"use client";

import { createTheme } from "@azrodorza/inkrr";
import { ThemeToggle } from "@azrodorza/inkrr/react";
import { APP_STORAGE_KEY } from "@/lib/app";

const theme = createTheme(APP_STORAGE_KEY);

/**
 * Header tools, top right. The interface is in French only, so there is no
 * language button: light/dark alone.
 */
export function TopTools() {
  return (
    <div className="top-tools">
      <ThemeToggle theme={theme} lang="fr" />
    </div>
  );
}
