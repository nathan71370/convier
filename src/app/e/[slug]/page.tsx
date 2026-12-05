import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarActions } from "@/components/CalendarActions";
import { Chat } from "@/components/Chat";
import { GuestList } from "@/components/GuestList";
import { RsvpForm } from "@/components/RsvpForm";
import { ShareButton } from "@/components/ShareButton";
import { countdown, formatRange, zoneLabel } from "@/lib/datetime";
import { getEventBySlug, hostName, listRsvps } from "@/lib/events";
import { loadConversation } from "@/lib/messages";
import { findMine, rsvpClosed, tally } from "@/lib/rsvp";
import { requestTime } from "@/lib/clock";
import { AuthProblem } from "@/components/AuthProblem";
import { appSlug, pageAuth, sessionToken } from "@/lib/session";
import { linkLegacyAccounts, syncMembers } from "@/lib/accounts";
import { getOrigin } from "@/lib/origin";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return { title: "Événement introuvable" };

  return {
    title: `${event.title} — Convier`,
    description: formatRange(event.startsAt, event.endsAt, event.allDay, event.timezone),
    openGraph: {
      title: event.title,
      description: [
        formatRange(event.startsAt, event.endsAt, event.allDay, event.timezone),
        event.location,
      ]
        .filter(Boolean)
        .join(" · "),
    },
  };
}

export default async function EventPage({ params }: Props) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  // Every page needs a session: the guest list is exactly the sort of thing a
  // stranger with a leaked link should not read.
  const auth = await pageAuth(`/e/${slug}`);
  if (auth.status !== "ok") {
    return <AuthProblem status={auth.status} pseudo={"pseudo" in auth ? auth.pseudo : undefined} />;
  }
  const user = auth.user;

  // Avant de lire la liste : le cache local des pseudos et des photos se
  // remet à jour depuis le SSO, pour qu'un visage changé sur le dashboard se
  // voie ici tout de suite. Une panne du service n'empêche rien — la liste
  // s'affiche alors avec le dernier état connu.
  // Quand c'est un admin qui regarde, les comptes d'avant le SSO pas encore
  // revenus sont d'abord rattachés par leur adresse, pour avoir eux aussi leur
  // pseudo et leur visage.
  const token = await sessionToken();
  await linkLegacyAccounts(token, auth.isAdmin);
  await syncMembers(token, appSlug());

  const [guests, host, origin, conversation] = await Promise.all([
    listRsvps(event.id),
    hostName(event),
    getOrigin(),
    loadConversation(event.id, user.id),
  ]);

  const counts = tally(guests);
  const mine = findMine(guests, user.id);
  const now = requestTime();
  const closed = rsvpClosed(event, now);
  const past = event.startsAt < now;
  const isHost = event.hostUserId === user.id;

  const when = formatRange(event.startsAt, event.endsAt, event.allDay, event.timezone);
  const publicUrl = `${origin}/e/${event.slug}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-24 sm:px-10">
      <nav className="mt-3 lg:mt-8" aria-label="Fil d'Ariane">
        <Link
          href="/"
          className="text-ink-soft hover:text-vermilion inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold transition-colors"
        >
          <span aria-hidden>←</span> Mes événements
        </Link>
      </nav>

      {/* Ownership used to travel in a secret URL. Now that it lives on the
          account, the way in has to be visible — otherwise a host who closed
          the replies has no way back to reopen them. */}
      {isHost ? (
        <div className="card animate-rise mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
          <p className="eyebrow text-vermilion">✦ Tu organises cet événement</p>
          <div className="flex flex-wrap gap-2">
            <ShareButton
              url={publicUrl}
              title={event.title}
              text={`${event.title} — ${when}`}
              label="Inviter"
              className="btn-ink px-5 py-2.5 text-sm"
            />
            <Link href={`/e/${event.slug}/manage`} className="btn-quiet">
              Gérer
            </Link>
          </div>
        </div>
      ) : null}

      <article className="animate-rise pt-6 lg:pt-10">
        <p className="eyebrow">
          {past ? "Événement passé" : countdown(event.startsAt, now)}
          {host ? ` · organisé par ${isHost ? "toi" : host}` : ""}
        </p>

        <h1
          className="font-title mt-3 text-[clamp(2.2rem,6vw,3.8rem)] leading-[1.02] tracking-[-0.02em] text-balance"
          style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
        >
          {event.title}
        </h1>

        <dl className="border-(--rule) mt-6 grid gap-x-10 gap-y-5 border-t pt-5 sm:grid-cols-2">
          <div>
            <dt className="eyebrow">Quand</dt>
            <dd className="mt-1 text-lg leading-snug first-letter:uppercase">
              {when}
              <span className="text-ink-faint block text-sm">
                heure de {zoneLabel(event.timezone)}
              </span>
            </dd>
          </div>
          {event.location ? (
            <div>
              <dt className="eyebrow">Où</dt>
              <dd className="mt-1 text-lg leading-snug">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="decoration-vermilion/50 hover:decoration-vermilion underline decoration-1 underline-offset-4"
                >
                  {event.location}
                </a>
                <span className="text-ink-faint block text-sm">ouvrir l&apos;itinéraire ↗</span>
              </dd>
            </div>
          ) : null}
        </dl>

        {event.description ? (
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-pretty whitespace-pre-line">
            {event.description}
          </p>
        ) : null}
      </article>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div className="min-w-0 space-y-8">
          <section
            className="card animate-rise p-5 sm:p-9"
            style={{ animationDelay: "120ms" }}
          >
            {closed ? (
              <div>
                <h2 className="font-title text-2xl">Les réponses sont closes</h2>
                <p className="text-ink-soft mt-2">
                  {isHost
                    ? "La date limite que tu as fixée est passée. Modifie l'événement pour la repousser ou la retirer."
                    : "La date limite fixée par l'organisateur est passée. La liste ci-contre reste consultable."}
                </p>
                {isHost ? (
                  <Link href={`/e/${event.slug}/manage`} className="btn-ink mt-5">
                    Modifier la date limite
                  </Link>
                ) : null}
              </div>
            ) : past ? (
              <div>
                <h2 className="font-title text-2xl">C&apos;est déjà passé</h2>
                <p className="text-ink-soft mt-2">
                  Cet événement a eu lieu. Tu peux encore voir qui était de la partie.
                </p>
              </div>
            ) : (
              <>
                <h2 className="font-title text-2xl leading-snug">
                  {mine ? `Bon retour, ${mine.name}` : "Tu viens ?"}
                </h2>
                {mine?.hostEditedAt ? (
                  <p className="border-(--rule) text-ink-soft mt-3 border-l-2 py-1 pl-4 text-sm text-pretty">
                    L&apos;organisateur a modifié ta réponse. Si ce n&apos;est pas
                    ce que tu voulais, corrige-la ci-dessous — elle redeviendra la
                    tienne.
                  </p>
                ) : null}
                <div className="mt-5">
                  <RsvpForm slug={event.slug} mine={mine} />
                </div>
              </>
            )}
          </section>

          {/* Under the answer, not above it: the calendar matters once you
              have said yes, and on a phone it used to push the question down. */}
          <section
            className="animate-rise flex flex-wrap gap-x-10 gap-y-6"
            style={{ animationDelay: "160ms" }}
          >
            {past ? null : (
              <div>
                <h2 className="eyebrow mb-2.5">Ajouter à mon calendrier</h2>
                <CalendarActions event={event} origin={origin} />
              </div>
            )}

            {event.immichShareUrl ? (
              <div>
                <h2 className="eyebrow mb-2.5">Album photo</h2>
                <a
                  href={event.immichShareUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="btn-quiet"
                >
                  Voir et déposer des photos ↗
                </a>
              </div>
            ) : null}

            <div>
              <h2 className="eyebrow mb-2.5">Faire passer</h2>
              <ShareButton
                url={publicUrl}
                title={event.title}
                text={`${event.title} — ${when}`}
                label="Partager le lien"
              />
            </div>
          </section>
        </div>

        <section className="animate-rise" style={{ animationDelay: "200ms" }}>
          <h2 className="eyebrow mb-5">Qui sera là</h2>
          <GuestList guests={guests} counts={counts} mineId={mine?.id} />
        </section>
      </div>

      <section className="animate-rise mt-16" style={{ animationDelay: "240ms" }}>
        <h2 className="eyebrow mb-5">La conversation</h2>
        <Chat slug={event.slug} initial={conversation} canModerate={isHost} />
      </section>
    </div>
  );
}
