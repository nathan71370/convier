import { linkify } from "@/lib/linkify";

/**
 * Renders message text as React elements, never as HTML. An <a> can only wrap
 * what `linkify` recognised as an http(s) address; everything else — including
 * anything that looks like markup — lands in a text node and stays inert.
 */
export function MessageBody({ body }: { body: string }) {
  return (
    <p className="leading-relaxed whitespace-pre-wrap">
      {linkify(body).map((segment, index) =>
        segment.type === "link" ? (
          <a
            key={index}
            href={segment.value}
            target="_blank"
            rel="noreferrer noopener"
            className="decoration-vermilion/50 hover:decoration-vermilion break-all underline decoration-1 underline-offset-2"
          >
            {segment.value}
          </a>
        ) : (
          <span key={index}>{segment.value}</span>
        ),
      )}
    </p>
  );
}
