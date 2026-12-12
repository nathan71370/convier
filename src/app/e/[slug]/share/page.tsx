import Link from "next/link";
import { CopyField } from "@/components/CopyField";
import { PageTop } from "@/components/PageTop";
import { ShareButton } from "@/components/ShareButton";
import { formatRange } from "@/lib/datetime";
import { requireOwnedEvent } from "@/lib/events";
import { AuthProblem } from "@/components/AuthProblem";
import { pageAuth } from "@/lib/session";
import { getOrigin } from "@/lib/origin";

export const metadata = { robots: { index: false } };

export default async function SharePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const auth = await pageAuth(`/e/${slug}/share`);
  if (auth.status !== "ok") {
    return <AuthProblem />;
  }
  const user = auth.user;
  const [event, origin] = await Promise.all([
    requireOwnedEvent(slug, user.id),
    getOrigin(),
  ]);

  const publicUrl = `${origin}/e/${event.slug}`;

  return (
    <div className="col-narrow">
      <PageTop back={{ href: "/", label: "Mes événements" }} />

      <div>
        <p className="eyebrow">C&apos;est créé</p>
        <h1 className="title mt-1 text-balance">{event.title}</h1>
        <p className="text-muted mt-2 first-letter:uppercase">
          {formatRange(event.startsAt, event.endsAt, event.allDay, event.timezone)}
        </p>
      </div>

      <div className="surface-block mt-6 space-y-6 sm:p-7">
        <CopyField
          label="Lien à partager"
          hint="envoie-le à tes invités"
          value={publicUrl}
        />

        <p className="aside text-pretty">
          Tes invités devront se connecter avec leur adresse e-mail pour
          répondre. C&apos;est ce qui leur permet de corriger leur réponse depuis
          un autre appareil, et à toi de savoir qui vient vraiment.
        </p>

        <div className="border-line flex flex-wrap gap-2 border-t pt-5">
          <ShareButton
            url={publicUrl}
            title={event.title}
            text={`${event.title} — ${formatRange(event.startsAt, event.endsAt, event.allDay, event.timezone)}`}
            label="Envoyer le lien"
            className="btn"
          />
          <Link href={`/e/${event.slug}`} className="btn btn-quiet">
            Voir la page de l&apos;événement
          </Link>
          <Link href={`/e/${event.slug}/manage`} className="btn btn-quiet">
            Modifier
          </Link>
        </div>
      </div>
    </div>
  );
}
