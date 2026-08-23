export type Segment = { type: "text" | "link"; value: string };

/**
 * Splits message text into segments so the component can render real React
 * elements instead of interpolating HTML.
 *
 * This is the whole defence: an <a> can only ever contain what this function
 * recognised as a URL, and nothing a visitor types can become markup. Only
 * http and https are recognised — `javascript:` and `data:` stay inert text.
 */
const URL_PATTERN = /(^|[\s(])(https?:\/\/[^\s<>"']+)/gi;

/** Trailing punctuation belongs to the sentence, not to the address. */
function trimTrailing(url: string): string {
  let end = url.length;
  while (end > 0) {
    const char = url[end - 1];
    if (".,;:!?".includes(char)) {
      end -= 1;
      continue;
    }
    // A closing bracket counts only if the URL opened one, so links to
    // Wikipedia articles survive while "(https://x.fr)" does not keep its ")".
    if (char === ")" || char === "]") {
      const open = char === ")" ? "(" : "[";
      const slice = url.slice(0, end);
      const opens = slice.split(open).length - 1;
      const closes = slice.split(char).length - 1;
      if (closes > opens) {
        end -= 1;
        continue;
      }
    }
    break;
  }
  return url.slice(0, end);
}

export function linkify(text: string): Segment[] {
  if (!text) return [];

  const segments: Segment[] = [];
  let cursor = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const [, prefix, rawUrl] = match;
    const url = trimTrailing(rawUrl);
    if (!url) continue;

    const start = (match.index ?? 0) + prefix.length;

    if (start > cursor) {
      segments.push({ type: "text", value: text.slice(cursor, start) });
    }
    segments.push({ type: "link", value: url });
    cursor = start + url.length;
  }

  if (cursor < text.length) {
    segments.push({ type: "text", value: text.slice(cursor) });
  }

  return segments;
}
