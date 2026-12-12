import { Avatar } from "./Avatar";
import type { RsvpStatus } from "@/db/schema";
import type { RsvpView, Tally } from "@/lib/rsvp";

const GROUPS: { status: RsvpStatus; title: string; mark: string }[] = [
  { status: "yes", title: "Présents", mark: "✓" },
  { status: "maybe", title: "Peut-être", mark: "?" },
  { status: "no", title: "Absents", mark: "✕" },
];

export function GuestList({
  guests,
  counts,
  mineId,
}: {
  guests: RsvpView[];
  counts: Tally;
  mineId?: string | null;
}) {
  if (guests.length === 0) {
    return (
      <p className="aside">
        Personne n&apos;a encore répondu. Sois le premier à te prononcer.
      </p>
    );
  }

  return (
    <div className="space-y-7">
      {/* The app's one coloured element: how many people are coming. */}
      <p className="heads">
        <span className="sticker">{counts.heads}</span>
        <span>{counts.heads > 1 ? "personnes attendues" : "personne attendue"}</span>
        {counts.maybe > 0 ? <small>· {counts.maybe} en attente</small> : null}
      </p>

      {GROUPS.map(({ status, title, mark }) => {
        const group = guests.filter((guest) => guest.status === status);
        if (group.length === 0) return null;

        return (
          <section key={status}>
            <h3 className="eyebrow flex items-center gap-2">
              <span className="mark" data-status={status} aria-hidden>
                {mark}
              </span>
              {/* Companions count: « Présents · 13 » under « 16 attendues »
                  read as three people gone missing. */}
              {title} · {status === "yes" ? counts.heads : group.length}
              {status === "yes" && counts.heads > group.length ? (
                <span className="hint">
                  dont {counts.heads - group.length} accompagnant
                  {counts.heads - group.length > 1 ? "s" : ""}
                </span>
              ) : null}
            </h3>
            <ul className="mt-3 space-y-3.5">
              {group.map((guest) => (
                <li key={guest.id} className="flex items-start gap-3.5">
                  <Avatar
                    name={guest.name}
                    photo={guest.photo}
                    size={40}
                    mine={guest.id === mineId}
                  />
                  <div className="min-w-0 pt-0.5">
                    <p className="leading-tight font-semibold">
                      {guest.name}
                      {guest.plusOnes > 0 ? (
                        <span className="text-muted font-normal">
                          {" "}
                          + {guest.plusOnes}
                        </span>
                      ) : null}
                      {guest.id === mineId ? (
                        <span className="tag ml-2 align-middle">toi</span>
                      ) : null}
                    </p>
                    {guest.message ? (
                      <p className="text-muted text-sm text-pretty">
                        « {guest.message} »
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
