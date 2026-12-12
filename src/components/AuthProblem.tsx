/**
 * L'état d'authentification qui ne doit pas rediriger : renvoyer vers la
 * connexion quand le service d'identité est en panne enverrait tout le monde
 * sur une page qui ne répond pas, sans un mot d'explication.
 *
 * (« Invitrr ne t'est pas encore ouvert » lived here too: the provider now
 * refuses, on its own page, people the app is not open to.)
 */
export function AuthProblem() {
  return (
    <div className="empty">
      <p className="eyebrow">Service indisponible</p>
      <h1 className="title">La connexion est en panne</h1>
      <p className="text-muted max-w-md text-pretty">
        Le service d&apos;identité ne répond pas pour le moment. Réessaie dans quelques minutes :
        rien n&apos;est perdu.
      </p>
    </div>
  );
}
