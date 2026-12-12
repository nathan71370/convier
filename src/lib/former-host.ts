/**
 * The app used to live at another address (`FORMER_HOSTS`, comma-separated).
 * A request arriving there is sent to the same path at `APP_URL`, marked with
 * `?moved=1` so the page can say that the address changed. Old invitation links
 * keep working for as long as the former host is routed to this container.
 */
export const MOVED_PARAM = "moved";

export function formerHostTarget(
  host: string | null | undefined,
  pathAndSearch: string,
  env: Record<string, string | undefined> = process.env,
): string | null {
  const former = (env.FORMER_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  const asked = host?.trim().toLowerCase().replace(/:\d+$/, "");
  if (!asked || !former.includes(asked) || !env.APP_URL) return null;
  let target: URL;
  try {
    // Resolved against APP_URL: a path such as `//evil.example` cannot leave it.
    const base = new URL(env.APP_URL);
    target = new URL(pathAndSearch.replace(/^\/+/, "/"), base);
    if (target.origin !== base.origin || target.host.toLowerCase() === asked) return null;
  } catch {
    return null;
  }
  target.searchParams.set(MOVED_PARAM, "1");
  return target.toString();
}
