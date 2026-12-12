import { createEvent } from "./actions";
import { EventCard } from "@/components/EventCard";
import { EventForm } from "@/components/EventForm";
import { PageTop } from "@/components/PageTop";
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
    return <AuthProblem />;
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
    <p role="status" className="note mb-5">
      L&apos;événement a été supprimé. Le lien partagé ne mène plus nulle part.
    </p>
  ) : null;

  // Someone who already has events came to find one, not to read the pitch:
  // the list takes the front of the page and the form waits beside it.
  if (hasEvents) {
    return (
      <div className="col">
        <PageTop title="Tes événements" />
        {notice}

        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <section className="min-w-0">
            <h2 className="eyebrow mb-3">À venir · {mine.upcoming.length}</h2>
            {mine.upcoming.length === 0 ? (
              <p className="aside">
                Rien de prévu pour l&apos;instant. Lance la prochaine soirée.
              </p>
            ) : (
              <ul className="grid gap-2">
                {mine.upcoming.map((entry) => (
                  <li key={entry.event.id}>
                    <EventCard entry={entry} now={now} />
                  </li>
                ))}
              </ul>
            )}

            {mine.past.length > 0 ? (
              <details className="group mt-8">
                <summary className="eyebrow hover:text-ink flex min-h-11 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                  <span className="transition-transform group-open:rotate-90" aria-hidden>
                    ›
                  </span>
                  Déjà passés · {mine.past.length}
                </summary>
                <ul className="mt-2 grid gap-2">
                  {mine.past.map((entry) => (
                    <li key={entry.event.id}>
                      <EventCard entry={entry} now={now} past />
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <section id="creer" className="surface-block scroll-mt-6 self-start sm:p-7">
            <h2 className="subtitle mb-5">Nouvel événement</h2>
            {form}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="col">
      <PageTop
        title={
          <>
            Un lien.
            <br />
            Tout le monde répond.
          </>
        }
      />
      {notice}

      <section className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div className="max-w-xl">
          <p className="text-muted text-[17px] text-balance">
            Crée ton événement en trente secondes, envoie le lien. Tes invités
            disent s&apos;ils viennent, l&apos;ajoutent à leur agenda d&apos;un
            clic, et retrouvent leur réponse depuis n&apos;importe quel appareil.
          </p>

          <ol className="steps mt-8">
            {STEPS.map(([number, title, detail]) => (
              <li key={number}>
                <b aria-hidden>{number}</b>
                <span>
                  <strong className="block font-semibold">{title}</strong>
                  <span className="text-muted text-sm">{detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div id="creer" className="surface-block scroll-mt-6 self-start sm:p-7">
          {form}
        </div>
      </section>
    </div>
  );
}
