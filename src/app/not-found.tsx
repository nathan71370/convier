import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <p className="eyebrow">Erreur 404</p>
      <h1 className="title">Ce lien ne mène à rien</h1>
      <p className="text-muted max-w-md text-pretty">
        L&apos;événement a peut-être été supprimé, ou l&apos;adresse comporte une
        coquille. Vérifie le lien qu&apos;on t&apos;a envoyé.
      </p>
      <Link href="/" className="btn mt-2">
        Retour à mes événements
      </Link>
    </div>
  );
}
