import { createEvent } from "./actions";
import { EventCard } from "@/components/EventCard";
import { EventForm } from "@/components/EventForm";
import { listMyEvents } from "@/lib/events";
import { requestTime } from "@/lib/clock";
import { AuthProblem } from "@/components/AuthProblem";
import { pageAuth } from "@/lib/session";
import { immichConfigured, readImmichConfig } from "@/lib/immich";
import { defaultStartLocal } from "@/lib/zoned";

const STEPS = [
  ["01", "Décris l'événement", "Un titre, une date. Le reste est facultatif."],
  ["02", "Partage le lien", "Message, groupe, QR code — peu importe."],
  ["03", "Regarde les réponses", "Prénoms, photos et présences en direct."],
] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const { deleted } = await searchParams;
  const auth = await pageAuth("/");
  if (auth.status !== "ok") {
    return <AuthProblem status={auth.status} pseudo={"pseudo" in auth ? auth.pseudo : undefined} />;
  }

  // Rendered in the server's zone; the browser swaps in its own on mount and
  // posts it back, so the hour the host sees is the hour that gets stored.
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const initial = {
    title: "",
    description: "",
    location: "",
    startLocal: defaultStartLocal(requestTime(), timezone),
    endLocal: "",
    deadlineLocal: "",
    allDay: false,
  };

  const now = requestTime();
  const mine = await listMyEvents(auth.user.id, now);
  const hasEvents = mine.upcoming.length + mine.past.length > 0;

  const form = (
    <EventForm
      action={createEvent}
      submitLabel="Créer l'événement"
      initial={initial}
      timezone={timezone}
      detectTimezone
      offerAlbum={immichConfigured(readImmichConfig())}
    />
  );

  const notice = deleted ? (
    <p
      role="status"
      className="border-(--rule) text-ink-soft animate-rise mt-6 border-l-2 py-2 pl-4 text-sm"
    >
      L&apos;événement a été supprimé. Le lien partagé ne mène plus nulle part.
    </p>
  ) : null;

  // Someone who already has events came to find one, not to read the pitch:
  // the list takes the front of the page and the form waits beside it.
  if (hasEvents) {
    return (
      <div className="mx-auto w-full max-w-5xl px-5 pb-24 sm:px-10">
        {notice}

        <div className="grid gap-12 pt-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pt-14">
          <section className="animate-rise min-w-0">
            <h1
              className="font-title text-[clamp(2rem,6vw,3rem)] leading-none tracking-[-0.02em]"
              style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
            >
              Tes événements
            </h1>

            <h2 className="eyebrow mt-8 mb-4">À venir · {mine.upcoming.length}</h2>
            {mine.upcoming.length === 0 ? (
              <p className="text-ink-soft border-(--rule) border-l-2 py-2 pl-4 text-sm">
                Rien de prévu pour l&apos;instant. Lance la prochaine soirée.
              </p>
            ) : (
              <ul className="space-y-3">
                {mine.upcoming.map((entry) => (
                  <li key={entry.event.id}>
                    <EventCard entry={entry} now={now} />
                  </li>
                ))}
              </ul>
            )}

            {mine.past.length > 0 ? (
              <details className="group mt-10">
                <summary className="eyebrow hover:text-vermilion flex min-h-11 cursor-pointer list-none items-center gap-2 transition-colors [&::-webkit-details-marker]:hidden">
                  <span className="transition-transform group-open:rotate-90" aria-hidden>
                    ›
                  </span>
                  Déjà passés · {mine.past.length}
                </summary>
                <ul className="mt-3 space-y-3">
                  {mine.past.map((entry) => (
                    <li key={entry.event.id}>
                      <EventCard entry={entry} now={now} past />
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <section
            id="creer"
            className="card animate-rise scroll-mt-6 self-start p-6 sm:p-9"
            style={{ animationDelay: "120ms" }}
          >
            <h2 className="eyebrow text-vermilion mb-6">✦ Nouvel événement</h2>
            {form}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-24 sm:px-10">
      {notice}

      <section className="animate-rise grid gap-12 pt-8 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20 lg:pt-20">
        <div className="max-w-xl">
          <p className="eyebrow">Invitations · un lien · une réponse</p>
          <h1
            className="font-title mt-5 text-[clamp(2.6rem,7vw,4.4rem)] leading-[0.95] tracking-[-0.02em]"
            style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
          >
            Un lien.
            <br />
            <span className="text-vermilion italic">Tout le monde</span>
            <br />
            répond.
          </h1>
          <p className="text-ink-soft mt-7 text-lg leading-relaxed text-balance">
            Crée ton événement en trente secondes, envoie le lien. Tes invités
            disent s&apos;ils viennent, l&apos;ajoutent à leur agenda d&apos;un
            clic, et retrouvent leur réponse depuis n&apos;importe quel appareil.
          </p>

          <ol className="mt-12 space-y-6">
            {STEPS.map(([number, title, detail], index) => (
              <li
                key={number}
                className="animate-rise flex gap-5"
                style={{ animationDelay: `${120 + index * 90}ms` }}
              >
                <span
                  className="font-title text-vermilion/70 text-2xl leading-none"
                  aria-hidden
                >
                  {number}
                </span>
                <span>
                  <strong className="block font-bold">{title}</strong>
                  <span className="text-ink-soft text-sm">{detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div
          id="creer"
          className="card animate-rise scroll-mt-6 self-start p-6 sm:p-9"
          style={{ animationDelay: "160ms" }}
        >
          {form}
        </div>
      </section>
    </div>
  );
}
