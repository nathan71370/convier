<div align="center">

<img src="public/icons/icon-192.png" width="96" alt="" />

# Convier

**Create an event, share a link.**

Your guests say whether they are coming, add it to their calendar in one click, and find their answer again from any device, without an account.

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="40"></a>

</div>

## Démarrer

Convier délègue la connexion à un fournisseur OpenID Connect (`limperiam-auth`
en production), par le paquet
[oidc-app-auth](https://github.com/nathan71370/oidc-app-auth). En local, il
faut donc faire tourner le fournisseur à côté (voir son README), y déclarer le
client `convier` avec l'adresse de retour `http://localhost:3000/auth/callback`
et l'adresse d'après déconnexion `http://localhost:3000/`, puis dans
`.env.local` :

```
APP_URL=http://localhost:3000
OIDC_ISSUER=http://localhost:3100
OIDC_CLIENT_ID=convier
OIDC_CLIENT_SECRET=...
OIDC_SCOPES="openid profile email groups"
DASHBOARD_URL=http://dashboard.localhost:3200
```

```bash
npm install && npx next dev -p 3000
```

Ouvre `http://localhost:3000`. Sans ces variables, le serveur refuse de
démarrer en nommant celle qui manque.

```bash
npm test        # tests unitaires (node --test)
npm run build   # build de production
npm run lint
```

## Comment ça marche

La connexion passe par OpenID Connect auprès de `limperiam-auth`, le service
d'identité partagé du domaine : un seul login pour Convier, le dashboard et
les autres applications. `src/proxy.ts` sert `/auth/login`, `/auth/callback`
et `/auth/logout`, renouvelle la session et renvoie vers la connexion qui n'en
a pas ; la session de Convier vit dans son propre cookie chiffré.
Une réponse appartient à une personne, pas à un navigateur — on répond depuis
son téléphone et on corrige depuis son ordinateur.

**L'accès se gère dans l'admin du SSO.** Pour ouvrir Convier à quelqu'un,
donne à l'un de ses groupes le droit sur l'application `convier`. Avoir ce
droit suffit pour répondre aux invitations **et** pour en créer. C'est le
fournisseur qui refuse, sur sa propre page, quelqu'un à qui Convier n'est pas
ouvert.

Un compte local est rattaché à une personne par l'identifiant numérique de son
compte dans le SSO (`sub` du jeton, stocké dans `users.auth_user_id`). L'adresse
e-mail ne sert qu'une fois, à rattacher un compte né avant le SSO qui n'a pas
encore d'identifiant ; un compte déjà rattaché à quelqu'un d'autre n'est jamais
repris par ce chemin.

Le pseudo et la photo appartiennent au compte limperiam et se changent sur le
tableau de bord ; ils apparaissent alors partout. Convier n'en garde qu'une
copie en cache (`users.pseudo`, `users.avatar_path`), rafraîchie à chaque
visite et à l'affichage de chaque événement. Elle sert à montrer quelqu'un qui
aurait quitté l'application plutôt que de le faire disparaître d'une liste.

Les photos sont servies par le SSO lui-même, sur sa propre origine, à toute
personne connectée. Si une image ne peut pas se charger — session expirée,
service momentanément injoignable — l'avatar retombe sur les initiales.

Deux états ne doivent jamais être confondus : **sans session**, on est
renvoyé vers la connexion (401 en JSON sur les routes d'API) ; **service
injoignable** au moment de renouveler la session, on reçoit un message clair
(et 503 sur les routes d'API), jamais une redirection vers une page de login
qui ne répondrait pas.

Restent servis sans session : la sonde `/api/health`, `/login` (qui ne fait
que rediriger) et les fichiers de l'application installable (manifest, service
worker, page hors-ligne, icônes) — voir `src/auth/public-path.ts`.

## Bascule sur limperiam-auth

> Historique : cette section décrit la première bascule, du temps du cookie
> partagé. La connexion passe depuis par OpenID Connect (voir plus haut) ;
> seule l'étape 4, la remontée des photos, reste utilisable telle quelle.

L'ordre compte : Convier ne peut afficher des photos que le service ne sert
pas encore.

**1.** Redéployer `limperiam-auth` puis `home-dashboard`. Le premier sait
désormais stocker et servir les photos de profil, le second les faire changer.

**2.** Dans l'admin du SSO, ajouter l'application `convier` au catalogue et
l'ouvrir aux groupes concernés. Sans ce droit, tout le monde — sauf les
administrateurs — verra « Convier ne t'est pas encore ouvert ».

**3.** Dans le Stack Komodo de Convier, retirer `AUTH_SECRET`,
`WHITELIST_HOST_FILE` et les variables `SMTP_*`, devenus inutiles, puis
redéployer.

**4.** Remonter les photos que Convier stockait lui-même vers le service. Le
script lit les anciennes colonnes, qui restent dans la base après la bascule :

```bash
docker exec <convier> node scripts/export-photos.mjs > /tmp/photos.json
docker cp /tmp/photos.json <limperiam-auth>:/tmp/photos.json
docker exec <limperiam-auth> node --import ./tests/register-ts.mjs scripts/import-avatars.ts /tmp/photos.json
docker exec <limperiam-auth> rm /tmp/photos.json && rm /tmp/photos.json
```

Les comptes sont appariés **par adresse e-mail**, et l'import laisse intact un
compte qui a déjà une photo. Supprime le fichier ensuite : il contient des
visages.

Chaque compte existant est rattaché à son identité SSO à sa première
connexion, par son adresse : réponses, messages et événements organisés
restent les siens. Ceux qui ne se sont pas encore reconnectés gardent le
prénom qu'ils avaient donné.

Les tables `sessions` et `login_codes` de l'ancienne connexion restent dans la
base, inertes. Elles ne sont plus créées sur une base neuve.

## Migration depuis la version sans comptes

Les réponses d'avant appartenaient à des navigateurs et n'ont pas d'adresse
e-mail. Rien n'est détruit : la table `guests` devient une archive.

Sauvegarde d'abord le volume — trente secondes, et tout le reste devient
rattrapable :

```bash
docker run --rm -v convier-data:/data -v "$PWD":/backup alpine \
  cp /data/local.db /backup/convier-$(date +%F).db
```

**1.** Déployer. Les nouvelles tables, les colonnes `guests.email` et
`guests.migrated_at`, et la reconstruction de `events` sans `admin_token` se
font au démarrage.

**2.** Lister les réponses à rattacher, avec le nom que la personne avait donné :

```bash
docker exec <conteneur> node -e '
const {createClient}=require("/app/node_modules/@libsql/client");
createClient({url:"file:/app/data/local.db"})
  .execute("select g.id, g.name, e.title from guests g join events e on e.id=g.event_id where g.migrated_at is null order by g.name")
  .then(r=>{r.rows.forEach(x=>console.log(`${x.id}\t${x.name}\t${x.title}`));process.exit(0)});'
```

**3.** Renseigner les adresses, en complétant la liste de couples :

```bash
docker exec <conteneur> node -e '
const {createClient}=require("/app/node_modules/@libsql/client");
const c=createClient({url:"file:/app/data/local.db"});
const couples = [
  ["g1","lea@exemple.fr"],
  ["g2","mehdi@exemple.fr"],
];
(async()=>{ for (const [id,email] of couples) {
  await c.execute({sql:"update guests set email=? where id=?",args:[email,id]});
} console.log("fait"); process.exit(0); })();'
```

**4.** Redémarrer le conteneur. Chaque ligne pourvue d'une adresse devient un
compte et une réponse ; les autres restent dans `guests`, intactes. Les logs
disent combien ont été promues.

**5.** Réclamer les événements d'avant, qui n'ont pas de propriétaire et que
personne ne pourrait donc administrer. À faire après t'être connecté une fois,
pour que ton compte existe :

```bash
docker exec <conteneur> node -e '
const {createClient}=require("/app/node_modules/@libsql/client");
const c=createClient({url:"file:/app/data/local.db"});
const EMAIL="toi@exemple.fr";
(async()=>{
  const u=await c.execute({sql:"select id from users where email=?",args:[EMAIL]});
  if(!u.rows.length){console.log("connecte-toi une fois d abord");process.exit(1);}
  const r=await c.execute({sql:"update events set host_user_id=? where host_user_id is null",args:[u.rows[0].id]});
  console.log("événements réclamés :", r.rowsAffected); process.exit(0);
})();'
```

L'étape 3 peut être répétée au fil de l'eau : la promotion est idempotente, et
une réponse retirée après coup n'est pas ressuscitée par un redémarrage.

Si tu restaures une sauvegarde dans le volume, rends la main à l'utilisateur du
conteneur, sinon l'application refusera de démarrer :

```bash
docker run --rm -v convier-data:/data alpine chown -R 1000:1000 /data
```

## Albums photo Immich

Renseigner `IMMICH_URL` et `IMMICH_API_KEY` fait apparaître une case à la
création d'un événement, et un bouton sur la page d'administration pour les
événements déjà créés. L'album est créé avec un lien public autorisant le dépôt,
affiché à tous les invités sur la page de l'événement.

L'album est créé **après** l'événement : une panne d'Immich n'empêche jamais
d'inviter des gens, et le bouton d'administration sert alors à réessayer.

Le bouton calendrier propose un fichier `.ics` (Apple Calendar, Outlook,
Thunderbird) et un lien Google Agenda. L'`UID` du fichier `.ics` est stable :
retélécharger après une modification met l'entrée à jour au lieu d'en créer une
seconde.

## Application installable

Convier s'installe sur l'écran d'accueil : « Installer l'application » dans
Chrome, ou Partager → « Sur l'écran d'accueil » dans Safari. Le manifest est
`src/app/manifest.ts`, les icônes sont générées par
`node scripts/generate-icons.mjs` à partir d'un seul dessin.

Le service worker (`public/sw.js`) est volontairement prudent : il ne met en
cache que les fichiers de build hashés et les icônes, **jamais une page ni une
réponse d'API**. Toutes dépendent de la session et changent d'une minute à
l'autre ; une liste d'invités périmée serait pire qu'une erreur. Sans réseau,
une page « Pas de connexion » remplace l'écran blanc. Il n'est enregistré
qu'en production, pour ne pas gêner le rechargement à chaud.

Pour publier une version du service worker qui change ce qu'il met en cache,
incrémente `CACHE` (`convier-v1` → `v2`) : l'ancien cache est supprimé à
l'activation.

## Fuseaux horaires

Les dates sont stockées en instants absolus (millisecondes epoch) et le fuseau
IANA de l'événement est conservé à part. La conversion entre horloge murale et
instant se fait **côté serveur** (`src/lib/zoned.ts`), y compris aux passages
heure d'été / heure d'hiver. Concrètement : un organisateur à Tokyo qui modifie
un événement parisien voit et saisit des heures de Paris.

## Structure

```
src/
  app/            pages (App Router) et Server Actions
  components/     interface — ne parle jamais à la base
  db/             schéma Drizzle et client libSQL
  lib/            fonctions pures : ics, fuseaux, validation, photo,
                  liste blanche, codes, migration, client Immich
```

Chaque module de `lib/` a une responsabilité unique et ses propres tests. Les
pages sont des composants serveur qui lisent la base directement ; les
mutations passent par des Server Actions. La seule route API est celle qui sert
le fichier `.ics`, parce qu'elle doit répondre avec ses propres en-têtes.

## Déployer sur Komodo

Le dépôt contient tout ce dont un Stack Komodo a besoin à sa racine :
`compose.yaml` et le `Dockerfile` qu'il référence. En mode **Git repo**, Komodo
clone le dépôt sur le serveur puis lance compose depuis ce clone — le
`build: context: .` trouve donc le Dockerfile et Komodo construit l'image
lui-même. Aucun registre externe n'est nécessaire.

Configuration du Stack :

| Champ | Valeur |
|---|---|
| Mode | Git repo |
| Repo / Branch | ton dépôt, `main` |
| Run directory | `.` (racine du dépôt) |
| File paths | `compose.yaml` |

Dans le champ **Environment** du Stack — Komodo l'écrit dans un `.env` qu'il
passe à compose via `--env-file` :

```
CONVIER_HOST=convier.limperiam.com
IMMICH_URL=...
IMMICH_API_KEY=...
```

```
OIDC_CLIENT_SECRET=...
```

`OIDC_CLIENT_SECRET` est obligatoire : sans lui, compose refuse de lancer le
Stack. C'est le secret du client `convier` déclaré chez le fournisseur, avec
l'adresse de retour `https://<CONVIER_HOST>/auth/callback` et l'adresse d'après
déconnexion `https://<CONVIER_HOST>/`. Les autres variables de connexion ont
des valeurs par défaut qui correspondent à la production (`APP_URL` dérivée de
`CONVIER_HOST`, fournisseur `https://auth.limperiam.com`, client `convier`).
Convier joint le fournisseur par son adresse publique uniquement.

Ce nom d'hôte alimente à la fois la règle de routage Traefik et `SITE_URL`,
l'origine publique utilisée pour les liens montrés à l'organisateur et pour
l'URL inscrite dans le `.ics`. Les faire dériver d'une même variable évite le
cas pénible où le proxy sert un domaine pendant que l'app envoie des liens vers
un autre. Si l'origine publique doit différer de `https://CONVIER_HOST`, pose
`SITE_URL` explicitement : elle prime.

Ce champ accepte l'interpolation des Variables et Secrets Komodo avec la
syntaxe à doubles crochets, si tu préfères centraliser la valeur :

```
CONVIER_HOST=[[CONVIER_HOST]]
```

### Traefik

Le service se rattache au réseau externe `traefik` et porte les labels de
routage ; il ne publie **aucun port** sur l'hôte. Traefik le joint par le
réseau docker sur le port 3000, ce qui évite d'exposer l'app en HTTP clair à
côté du HTTPS servi par le proxy. Le réseau doit exister sur le serveur :

```bash
docker network create traefik   # si ce n'est pas déjà fait
```

Le volume nommé `convier-data` monté sur `/app/data` porte la base SQLite.
C'est la seule chose à ne pas perdre : les redéploiements et les mises à jour
d'image le laissent intact, mais un `down -v` efface tous les événements.

Un webhook sur le dépôt permet de redéployer automatiquement à chaque push.

## Déploiement

L'application parle à libSQL. En local c'est un fichier ; en production, pointe
`DATABASE_URL` vers une base [Turso](https://turso.tech) — le code ne change
pas.

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | `file:./data/local.db` par défaut, ou `libsql://…` en production |
| `DATABASE_AUTH_TOKEN` | jeton Turso, en production uniquement |
| `SITE_URL` | origine publique utilisée dans les liens partagés et le `.ics` ; déduite des en-têtes de la requête si absente |
| `APP_URL` | adresse publique de l'application (origine, sans chemin) ; obligatoire. Sert aux adresses de retour de la connexion |
| `OIDC_ISSUER` | le fournisseur OpenID Connect, à son adresse publique (`https://auth.limperiam.com`) ; obligatoire. Sert aussi aux photos et à la liste des membres |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | le client de Convier chez le fournisseur (`convier`) ; obligatoires |
| `OIDC_SCOPES` | `openid profile email groups` — `email` est nécessaire pour créer ou rattacher un compte |
| `DASHBOARD_URL` | où l'on change son pseudo et sa photo (`https://dashboard.limperiam.com`) |
| `IMMICH_URL`, `IMMICH_API_KEY` | albums photo partagés ; absentes, la fonctionnalité est masquée |

Volontairement pas préfixée `NEXT_PUBLIC_` : ces variables-là sont figées à la
compilation, ce qui lierait une image construite à un seul domaine. `SITE_URL`
est lue côté serveur à chaque requête, donc la même image sert n'importe quel
hôte.

## Support

Convier is free and stays that way. If it is useful to you, you can buy me a coffee.

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>
