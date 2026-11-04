import Link from "next/link";
import { logoutUrl } from "limperiam-auth-client";
import { Avatar } from "@/components/Avatar";
import type { EventRow } from "@/db/schema";
import { requestTime } from "@/lib/clock";
import { formatRange } from "@/lib/datetime";
import { listAnsweredEvents, listHostedEvents } from "@/lib/events";
import { AuthProblem } from "@/components/AuthProblem";
import { pageAuth } from "@/lib/session";

export const metadata = { title: "Mon profil — Convier", robots: { index: false } };

function EventList({ events, empty }: { events: EventRow[]; empty: string }) {
  if (events.length === 0) {
    return <p className="text-ink-faint text-sm">{empty}</p>;
  }

  return (
    <ul className="space-y-3">
      {events.map((event) => (
        <li key={event.id}>
          <Link
            href={`/e/${event.slug}`}
            className="border-(--rule) hover:border-ink-faint block border-l-2 py-1 pl-4 transition-colors"
          >
            <span className="block font-bold">{event.title}</span>
            <span className="text-ink-soft text-sm first-letter:uppercase">
              {formatRange(event.startsAt, event.endsAt, event.allDay, event.timezone)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Là où vivent le pseudo et la photo, pour toutes les applications. */
function dashboardUrl(): string {
  return (process.env.DASHBOARD_URL ?? "https://dashboard.limperiam.com").replace(/\/+$/, "");
}

export default async function ProfilePage() {
  const auth = await pageAuth("/profil");
  if (auth.status !== "ok") {
    return <AuthProblem status={auth.status} pseudo={"pseudo" in auth ? auth.pseudo : undefined} />;
  }
  const user = auth.user;
  const now = requestTime();

  const [hosted, answered] = await Promise.all([
    listHostedEvents(user.id),
    listAnsweredEvents(user.id, now),
  ]);

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pt-10 pb-24 sm:px-10">
      <div className="animate-rise flex items-center gap-4">
        <Avatar name={auth.pseudo} photo={auth.avatarSrc} size={64} />
        <div className="min-w-0">
          <h1
            className="font-title text-[clamp(1.8rem,5vw,2.5rem)] leading-tight tracking-[-0.02em]"
            style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
          >
            {auth.pseudo}
          </h1>
          <p className="text-ink-soft truncate font-mono text-sm">{user.email}</p>
        </div>
      </div>

      {/* Le pseudo et la photo appartiennent au compte limperiam : les
          modifier ici créerait une seconde identité qui divergerait. */}
      <div className="card animate-rise mt-8 p-7 sm:p-9" style={{ animationDelay: "100ms" }}>
        <p className="text-ink-soft text-pretty">
          Ton pseudo et ta photo sont ceux de ton compte limperiam : les changer
          sur le tableau de bord les change aussi ici, et dans toutes tes
          applications.
        </p>
        <a href={dashboardUrl()} className="btn-quiet mt-5">
          Changer mon pseudo ou ma photo ↗
        </a>
      </div>

      <section className="animate-rise mt-12" style={{ animationDelay: "160ms" }}>
        <h2 className="eyebrow mb-4">Que tu organises · {hosted.length}</h2>
        <EventList events={hosted} empty="Tu n'as encore rien organisé." />
      </section>

      <section className="animate-rise mt-12" style={{ animationDelay: "200ms" }}>
        <h2 className="eyebrow mb-4">À venir · {answered.upcoming.length}</h2>
        <EventList
          events={answered.upcoming}
          empty="Aucune invitation en attente pour le moment."
        />
      </section>

      <section className="animate-rise mt-12" style={{ animationDelay: "240ms" }}>
        <h2 className="eyebrow mb-4">Déjà passés · {answered.past.length}</h2>
        <EventList events={answered.past} empty="Rien dans tes archives." />
      </section>

      {/* POST, jamais GET : la route du SSO refuse le GET pour qu'une balise
          <img> sur un site tiers ne déconnecte personne. Et la déconnexion vaut
          pour toutes les applications du domaine. */}
      <form action={logoutUrl()} method="post" className="border-(--rule) mt-14 border-t pt-6">
        <button
          type="submit"
          className="text-ink-soft hover:text-no text-sm font-semibold underline underline-offset-4 transition-colors"
        >
          Me déconnecter de toutes les applications
        </button>
      </form>
    </div>
  );
}
