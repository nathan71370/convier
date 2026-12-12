import Link from "next/link";
import type { RsvpStatus } from "@/db/schema";
import { countdown, dateParts, formatShort } from "@/lib/datetime";
import type { MyEvent } from "@/lib/events";

const MINE: Record<RsvpStatus, { label: string; mark: string }> = {
  yes: { label: "Tu y vas", mark: "✓" },
  maybe: { label: "Peut-être", mark: "?" },
  no: { label: "Tu n'y vas pas", mark: "✕" },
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
    <Link href={`/e/${event.slug}`} className="event-row" data-past={past || undefined}>
      <div className="event-day" aria-hidden>
        <span>{date.weekday}</span>
        <b>{date.day}</b>
        <span>{date.month}</span>
      </div>

      <div className="min-w-0">
        <p className="event-name truncate">{event.title}</p>
        <p className="event-meta truncate">
          <span className="sr-only">
            {date.weekday} {date.day} {date.month},{" "}
          </span>
          {formatShort(event.startsAt, event.allDay, event.timezone)}
          {event.location ? ` · ${event.location}` : ""}
        </p>

        <p className="event-tags">
          {answer && mine ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="mark" data-status={mine} aria-hidden>
                {answer.mark}
              </span>
              {answer.label}
            </span>
          ) : null}
          {isHost ? <span className="tag">Tu organises</span> : null}
          <span className="text-muted font-normal">
            {answers === 0 ? "Aucune réponse" : null}
            {answers === 0 && !past ? " · " : null}
            {past ? null : countdown(event.startsAt, now)}
          </span>
        </p>
      </div>

      {/* The app's one coloured element: how many people are coming. */}
      {answers > 0 ? (
        <span className="event-heads">
          <span className="sticker">{heads}</span>
          <span>attendu{heads > 1 ? "s" : ""}</span>
        </span>
      ) : (
        <span className="text-muted text-lg" aria-hidden>
          →
        </span>
      )}
    </Link>
  );
}
