import Link from "next/link";
import { deleteEvent, updateEvent } from "@/app/actions";
import { AlbumButton } from "@/components/AlbumButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { CopyField } from "@/components/CopyField";
import { GuestAdminList } from "@/components/GuestAdminList";
import { EventForm } from "@/components/EventForm";
import { ShareButton } from "@/components/ShareButton";
import { listRsvps, requireOwnedEvent } from "@/lib/events";
import { AuthProblem } from "@/components/AuthProblem";
import { pageAuth } from "@/lib/session";
import { tally } from "@/lib/rsvp";
import { immichConfigured, readImmichConfig } from "@/lib/immich";
import { getOrigin } from "@/lib/origin";
import { epochToLocalInput } from "@/lib/zoned";

export const metadata = { robots: { index: false } };

export default async function ManagePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const auth = await pageAuth(`/e/${slug}/manage`);
  if (auth.status !== "ok") {
    return <AuthProblem status={auth.status} pseudo={"pseudo" in auth ? auth.pseudo : undefined} />;
  }
  const user = auth.user;
  const [event, origin] = await Promise.all([
    requireOwnedEvent(slug, user.id),
    getOrigin(),
  ]);

  const guests = await listRsvps(event.id);
  const counts = tally(guests);

  const publicUrl = `${origin}/e/${event.slug}`;
  const total = counts.yes + counts.maybe + counts.no;

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-24 sm:px-10">
      <nav className="mt-3 lg:mt-8" aria-label="Fil d'Ariane">
        <Link
          href={`/e/${event.slug}`}
          className="text-ink-soft hover:text-vermilion inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold transition-colors"
        >
          <span aria-hidden>←</span> Retour à la page de l&apos;événement
        </Link>
      </nav>

      <div className="animate-rise pt-4">
        <p className="eyebrow">Gérer l&apos;événement</p>
        <h1
          className="font-title mt-3 text-[clamp(1.9rem,5vw,2.8rem)] leading-tight tracking-[-0.02em]"
          style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
        >
          {event.title}
        </h1>
        <p className="text-ink-soft mt-2 text-sm">
          <span className="text-yes font-semibold">
            {counts.heads} présent{counts.heads > 1 ? "s" : ""}
          </span>
          {counts.heads > counts.yes
            ? ` (dont ${counts.heads - counts.yes} accompagnant${counts.heads - counts.yes > 1 ? "s" : ""})`
            : ""}{" "}
          · {counts.maybe} peut-être · {counts.no} absent{counts.no > 1 ? "s" : ""}
        </p>
      </div>

      <div className="mt-8 grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <section
          className="card animate-rise self-start p-5 sm:p-9"
          style={{ animationDelay: "100ms" }}
        >
          <h2 className="eyebrow mb-6">Les informations</h2>
          <EventForm
            action={updateEvent}
            submitLabel="Enregistrer"
            hidden={{ slug: event.slug }}
            timezone={event.timezone}
            detectTimezone={false}
            initial={{
              title: event.title,
              description: event.description ?? "",
              location: event.location ?? "",
              startLocal: epochToLocalInput(event.startsAt, event.timezone, event.allDay),
              endLocal: event.endsAt
                ? epochToLocalInput(event.endsAt, event.timezone, event.allDay)
                : "",
              deadlineLocal: event.rsvpDeadline
                ? epochToLocalInput(event.rsvpDeadline, event.timezone, false)
                : "",
              allDay: event.allDay,
            }}
          />
        </section>

        <div className="min-w-0 space-y-10">
          {/* First on a phone: inviting people is why a host comes back here. */}
          <section className="animate-rise" style={{ animationDelay: "120ms" }}>
            <CopyField
              label="Lien à partager"
              hint="celui que reçoivent tes invités"
              value={publicUrl}
            />
            <ShareButton
              url={publicUrl}
              title={event.title}
              label="Envoyer le lien"
              className="btn-quiet mt-3"
            />
          </section>

          <section className="animate-rise" style={{ animationDelay: "140ms" }}>
            <h2 className="eyebrow mb-2">Les réponses · {guests.length}</h2>
            <GuestAdminList guests={guests} slug={event.slug} />
          </section>

          <section className="animate-rise" style={{ animationDelay: "150ms" }}>
            <h2 className="eyebrow mb-3">Album photo</h2>
            {event.immichShareUrl ? (
              <a
                href={event.immichShareUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="btn-quiet"
              >
                Ouvrir l&apos;album ↗
              </a>
            ) : immichConfigured(readImmichConfig()) ? (
              <AlbumButton slug={event.slug} />
            ) : (
              <p className="text-ink-faint text-sm">
                Immich n&apos;est pas configuré sur ce serveur.
              </p>
            )}
          </section>

          <form action={deleteEvent} className="border-(--rule) border-t pt-6">
            <input type="hidden" name="slug" value={event.slug} />
            <h2 className="eyebrow">Zone sans retour</h2>
            <p className="text-ink-soft mt-2 mb-4 text-sm text-pretty">
              Supprimer l&apos;événement efface aussi{" "}
              {total === 0
                ? "la conversation"
                : `les ${total} réponse${total > 1 ? "s" : ""} reçue${total > 1 ? "s" : ""}`}
              . Le lien partagé cessera de fonctionner immédiatement.
            </p>
            <ConfirmSubmit
              label="Supprimer l'événement"
              confirmLabel="Oui, supprimer définitivement"
              className="border-no text-no hover:bg-no inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-bold transition-colors hover:text-(--surface)"
            />
          </form>
        </div>
      </div>
    </div>
  );
}
