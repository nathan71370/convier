import Link from "next/link";
import type { RsvpStatus } from "@/db/schema";
import { countdown, dateParts, formatShort } from "@/lib/datetime";
import type { MyEvent } from "@/lib/events";

const MINE: Record<RsvpStatus, { label: string; mark: string; tint: string }> = {
  yes: { label: "Tu y vas", mark: "✓", tint: "var(--color-yes)" },
  maybe: { label: "Peut-être", mark: "?", tint: "var(--color-maybe)" },
  no: { label: "Tu n'y vas pas", mark: "✕", tint: "var(--color-no)" },
};

/**
 * One event in a list. The whole row is the link: on a phone nobody aims for
 * a title, they press the block.
 */
export function EventCard({
  entry,
  now,
  past = false,
}: {
  entry: MyEvent;
  now: number;
  past?: boolean;
}) {
  const { event, isHost, mine, heads, answers } = entry;
  const date = dateParts(event.startsAt, event.timezone);
  const answer = mine ? MINE[mine] : null;

  return (
    <Link
      href={`/e/${event.slug}`}
      className={`card group flex items-stretch gap-4 p-4 transition-transform hover:-translate-y-0.5 active:translate-y-0 sm:gap-5 sm:p-5 ${
        past ? "opacity-70 hover:opacity-100" : ""
      }`}
    >
      <div
        className="border-(--rule) flex w-14 shrink-0 flex-col items-center justify-center border-r pr-4 text-center sm:w-16 sm:pr-5"
        aria-hidden
      >
        <span className="eyebrow">{date.weekday}</span>
        <span className="font-title text-vermilion text-3xl leading-none">{date.day}</span>
        <span className="text-ink-soft text-xs font-semibold">{date.month}</span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-title truncate text-xl leading-snug">{event.title}</p>
        <p className="text-ink-soft truncate text-sm">
          <span className="sr-only">
            {date.weekday} {date.day} {date.month},{" "}
          </span>
          {formatShort(event.startsAt, event.allDay, event.timezone)}
          {event.location ? ` · ${event.location}` : ""}
        </p>

        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
          {answer ? (
            <span style={{ color: answer.tint }}>
              {answer.mark} {answer.label}
            </span>
          ) : null}
          {isHost ? <span className="text-vermilion">✦ Tu organises</span> : null}
          <span className="text-ink-soft font-normal">
            {answers === 0
              ? "Aucune réponse"
              : `${heads} attendu${heads > 1 ? "s" : ""}`}
            {past ? "" : ` · ${countdown(event.startsAt, now)}`}
          </span>
        </p>
      </div>

      <span
        className="text-ink-faint group-hover:text-vermilion self-center text-lg transition-colors"
        aria-hidden
      >
        →
      </span>
    </Link>
  );
}
