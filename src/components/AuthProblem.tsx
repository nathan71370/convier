/**
 * L'état d'authentification qui ne doit pas rediriger : renvoyer vers la
 * connexion quand le service d'identité est en panne enverrait tout le monde
 * sur une page qui ne répond pas, sans un mot d'explication.
 *
 * (« Convier ne t'est pas encore ouvert » lived here too: the provider now
 * refuses, on its own page, people the app is not open to.)
 */
export function AuthProblem() {
  return (
    <div className="mx-auto w-full max-w-xl px-6 pt-16 pb-24 text-center sm:px-10">
      <p className="eyebrow text-vermilion">Service indisponible</p>
      <h1
        className="font-title mt-4 text-[clamp(2rem,6vw,3rem)] leading-tight tracking-[-0.02em]"
        style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
      >
        La connexion est en panne
      </h1>
      <p className="text-ink-soft mt-4 text-pretty">
        Le service d&apos;identité ne répond pas pour le moment. Réessaie dans quelques minutes :
        rien n&apos;est perdu.
      </p>
    </div>
  );
}
