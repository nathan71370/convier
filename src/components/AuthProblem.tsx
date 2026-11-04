/**
 * Les deux états d'authentification qui ne doivent pas rediriger.
 *
 * `unavailable` surtout : renvoyer vers la connexion quand le service
 * d'identité est en panne enverrait tout le monde sur une page qui ne répond
 * pas, sans un mot d'explication.
 */
export function AuthProblem({
  status,
  pseudo,
}: {
  status: "noAccess" | "unavailable";
  pseudo?: string;
}) {
  return (
    <div className="mx-auto w-full max-w-xl px-6 pt-16 pb-24 text-center sm:px-10">
      <p className="eyebrow text-vermilion">
        {status === "noAccess" ? "Accès réservé" : "Service indisponible"}
      </p>
      <h1
        className="font-title mt-4 text-[clamp(2rem,6vw,3rem)] leading-tight tracking-[-0.02em]"
        style={{ fontVariationSettings: "'SOFT' 40, 'WONK' 1" }}
      >
        {status === "noAccess"
          ? `Convier ne t'est pas encore ouvert${pseudo ? `, ${pseudo}` : ""}`
          : "La connexion est en panne"}
      </h1>
      <p className="text-ink-soft mt-4 text-pretty">
        {status === "noAccess"
          ? "Ton compte limperiam existe bien, mais il n'a pas encore accès à Convier. Demande à l'organisateur de te l'ouvrir."
          : "Le service d'identité ne répond pas pour le moment. Réessaie dans quelques minutes : rien n'est perdu."}
      </p>
    </div>
  );
}
