"use client";

import { useEffect, useSyncExternalStore } from "react";
import { APP_NAME, APP_STORAGE_KEY } from "@/lib/app";
import { MOVED_PARAM } from "@/lib/former-host";

const SEEN_KEY = `${APP_STORAGE_KEY}-moved-seen`;
const VISIT_KEY = `${APP_STORAGE_KEY}-moved`;

// The notice reads the device's storage: a tiny store lets React re-read it
// once the address has been cleaned, and when the notice is dismissed.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const notify = () => listeners.forEach((listener) => listener());
function read(): boolean {
  try {
    return sessionStorage.getItem(VISIT_KEY) === "1" && localStorage.getItem(SEEN_KEY) !== "1";
  } catch {
    // Storage refused (private mode): no notice rather than a broken page.
    return false;
  }
}

/**
 * Shown to people who arrive from the former address (`?moved=1`, see
 * `lib/former-host.ts`): the app has a new name and a new address. It stays
 * for the visit, comes back at each arrival from the old address, and is gone
 * for good once dismissed on this device.
 */
export function MovedNotice() {
  const shown = useSyncExternalStore(subscribe, read, () => false);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has(MOVED_PARAM)) return;
      url.searchParams.delete(MOVED_PARAM);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      sessionStorage.setItem(VISIT_KEY, "1");
      notify();
    } catch {}
  }, []);

  if (!shown) return null;
  return (
    <div className="moved-notice" role="status">
      <p>
        <strong>Convier s&apos;appelle maintenant {APP_NAME}.</strong> L&apos;adresse a changé : mets à jour ton
        raccourci, et si tu avais installé l&apos;app sur ton téléphone, réinstalle-la depuis cette adresse.
      </p>
      <button
        type="button"
        className="btn btn-quiet btn-sm"
        onClick={() => {
          try {
            localStorage.setItem(SEEN_KEY, "1");
          } catch {}
          notify();
        }}
      >
        Compris
      </button>
    </div>
  );
}
