# Chat par événement — Design

Date : voir le nom du fichier

## Problème

Une invitation soulève des questions qui n'ont aujourd'hui nulle part où aller :
qui ramène quoi, à quelle heure on arrive vraiment, est-ce qu'il reste de la
place en voiture. Ces échanges partent dans un groupe de messagerie parallèle,
séparé de l'événement, et se perdent.

## Périmètre

Chaque événement porte une conversation. Toute personne connectée capable
d'ouvrir le lien peut y écrire, les liens sont cliquables, les emoji passent
tels quels, et chaque message accepte des réactions.

Hors périmètre : modification d'un message après envoi, notifications, réponses
en fil, indicateur de frappe, pièces jointes, chiffrement.

## Décisions

| Sujet | Choix | Raison |
|---|---|---|
| Fraîcheur | Interrogation périodique, 5 s | Aucune connexion longue à maintenir derrière le proxy. Pour un groupe d'amis, l'écart avec du vrai push est imperceptible, et une classe entière de pannes disparaît. |
| Interrogation | Suspendue quand l'onglet est caché | Sans cela, un téléphone au fond d'une poche interroge le serveur toute la nuit. |
| Écriture | Toute personne connectée | La connexion est déjà la barrière. Quelqu'un qui hésite à venir a justement des questions à poser avant de répondre. |
| Suppression | La sienne, ou n'importe laquelle pour l'organisateur | C'est son événement. Suppression réelle : dans une conversation courte, un « message supprimé » qui persiste est plus bruyant que le vide. |
| Modification | Aucune | Une conversation qui se réécrit après coup devient impossible à suivre. |
| Réactions | Palette de huit | Couvre l'usage réel sans charger de bibliothèque d'emoji. |

## Modèle de données

`messages` — `id`, `event_id` (cascade), `user_id` (cascade), `body`,
`created_at`. Index sur `(event_id, created_at)`.

`message_reactions` — `id`, `message_id` (cascade), `user_id` (cascade),
`emoji`, `created_at`, avec unicité sur `(message_id, user_id, emoji)`. Cette
contrainte est ce qui rend la bascule d'une réaction idempotente : réagir deux
fois ne crée pas deux lignes, et retirer revient à supprimer la ligne.

L'identité de l'auteur vient de `users`, comme partout ailleurs : changer sa
photo la met à jour dans toute la conversation.

## Rafraîchissement

`GET /api/e/[slug]/messages` exige une session et rend les 200 derniers
messages avec leurs réactions groupées par emoji.

La réponse porte une **version** — identifiant du dernier message, nombre de
messages, nombre de réactions. Le client la renvoie au tour suivant ; si rien
n'a bougé, le serveur répond 204 et le client ne réaffiche rien. Trois valeurs
suffisent parce que rien n'est modifiable : seules des créations et des
suppressions peuvent changer l'état.

Le client remplace intégralement sa liste à chaque tour plutôt que de fusionner
des deltas. À cette échelle le coût est négligeable, et cela supprime toute une
famille de bugs de synchronisation.

Envoyer passe par une Server Action, avec affichage optimiste immédiat suivi
d'une interrogation forcée : attendre cinq secondes pour voir son propre
message donnerait l'impression que l'envoi a échoué.

## Liens dans les messages

Rendre du texte saisi par un visiteur en HTML cliquable est le chemin le plus
court vers une injection. `dangerouslySetInnerHTML` n'est donc pas utilisé.

`src/lib/linkify.ts` découpe le texte en segments — `{ type: "text" }` ou
`{ type: "link" }` — et le composant rend de vrais éléments React à partir de
cette liste. Un `<a>` ne peut donc contenir que ce que la fonction a reconnu
comme une URL, et rien d'autre ne devient balise.

Seuls `http://` et `https://` sont cliquables. `javascript:`, `data:` et le
reste restent du texte inerte. Les liens s'ouvrent dans un nouvel onglet avec
`rel="noreferrer noopener"`.

## Erreurs

Le corps d'un message est validé par Zod : non vide après nettoyage, 2000
caractères au plus. Un emoji de réaction doit appartenir à la palette : accepter
n'importe quelle chaîne ferait de la colonne un champ de texte libre affiché à
tous.

Supprimer un message qu'on ne possède pas, sur un événement qu'on n'organise
pas, ne fait rien et ne le dit pas — la même réponse que si le message n'existait
pas.

Aucun garde-fou anti-flood au-delà de la limite de longueur. C'est un choix
assumé : l'ajouter maintenant serait deviner un problème qui ne s'est pas posé.

## Tests

Les fonctions pures portent le risque : découpage des liens (URL en fin de
phrase, ponctuation collée, plusieurs liens, `javascript:`, texte sans lien),
groupement des réactions par emoji avec marquage de celles de l'utilisateur
courant, et calcul de version.

Le parcours est ensuite vérifié dans le navigateur avec deux comptes : envoi,
apparition chez l'autre par interrogation, réaction, bascule, suppression, et
suppression par l'organisateur d'un message qui n'est pas le sien.
