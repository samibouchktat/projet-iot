# Journal WEConnect

> Ce journal décrit les recettes de la version complète de WEConnect. Les modules à intégrer dans ce dépôt et les conditions de démarrage sont indiqués dans le [guide de collaboration](../README.md#cloner-et-créer-ta-branche).

## 5 décembre 2026 · Sprint 0 — Project Foundation

**État de la revue** — Sprint 0 opérationnel et prêt pour la revue architecturale. Les trois images WEConnect ont été construites et les huit conteneurs sont passés à l’état `healthy`. La recette d’intégration et le contrôle indépendant des URL locales ont réussi.

### Réalisations

- Lecture d’`AGENTS.md`, `CAHIER_DES_CHARGES.md`, `ARCHITECTURE.md`, `ROADMAP.md` et `PROMPT_CODEX.md`, du document Word, du texte de conception, des deux PDF (2 et 22 pages) et des 11 diagrammes UML. Écarts de version consignés dans `docs/decisions/`.
- Core API FastAPI et Core Worker issus de la même image. Les deux processus gèrent leurs connexions SQLAlchemy async et Redis pendant leur cycle de vie. Sondes de vivacité et de disponibilité, et contrat OpenAPI accessible via Nginx.
- Protocol Gateway dans une image indépendante. SDK typé, découverte des entry points, validation des identifiants et de la version du SDK, gestion du démarrage et de l’arrêt, publication d’enveloppes vers les streams de la Gateway. Les adaptateurs métier MQTT et HTTP seront installés avec le lot objets et protocoles.
- Application Angular standalone en TypeScript strict, PrimeNG et Tailwind. L’écran de supervision interroge les trois processus et distingue une dépendance indisponible d’une sonde injoignable.
- Compose à huit services en profil `dev`, volumes persistants, réseaux de données isolés et publications sur `127.0.0.1`. Mosquitto exige un identifiant et limite le compte technique au topic de santé. Mailpit expose son interface en local et son SMTP sur le réseau du Worker.
- Migration Alembic `0001_foundation`, scripts PowerShell de lancement et de recette, tests Pytest et workflow GitHub Actions. Git est resté sur `main`, sans commit ni push.

### Versions verrouillées

| Couche | Versions |
|---|---|
| Python | CPython **3.12.16** dans l’image et pour les tests de la session, uv **0.13.13**. Python **3.11.9** est l’installation initiale de Windows. |
| Backend | FastAPI **0.165.2**, Pydantic **2.14.4**, SQLAlchemy **2.0.59**, asyncpg **0.32.0**, Alembic **1.20.1**, redis-py **8.2.0**, Uvicorn **0.55.0**. Voir `uv.lock`. |
| Frontend | Node **22.16.0**, npm **11.10.0**, Angular Framework **21.2.27**, CLI et builder **21.2.32**, CDK **21.2.14**, TypeScript **5.9.3**, RxJS **7.8.2**, PrimeNG **21.1.10**, Tailwind/PostCSS Tailwind **4.3.5**. Voir `apps/frontend/package-lock.json`. |
| Futurs widgets | Gridster2 **21.0.1**, ECharts **6.1.0** et Leaflet **1.9.4** résolus et installés dans les dépendances de développement. Leur intégration fonctionnelle relève du Dashboard Studio. |
| Déploiement | Docker Compose **v2.40.3-desktop.1**. Images verrouillées par digest pour PostgreSQL **17.10**, Redis **8.8.0**, Mosquitto **2.0.22**, Mailpit **1.29.6**, Nginx **1.30.2** et les images de build Python/Node. |

Les contraintes Node et TypeScript ont été recoupées avec la documentation Angular et les champs `engines` et `peerDependencies` du registre npm. Installation avec vérification stricte des dépendances pairs. [Compatibilité Angular](https://angular.dev/reference/versions)

### Commandes et résultats observés

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Dépôt et environnement | `git status --short --branch`, `git remote`, `node --version`, `npm --version`, `python --version`, `docker compose version` | `main` sans commit, remote `origin`, versions locales vérifiées. |
| Inventaire et ports | `docker ps`, vue **Only show running containers** de Docker Desktop, essais de liaison TCP sur `127.0.0.1` | Le CLI a été refusé. Docker Desktop affichait zéro conteneur en cours d’exécution au moment de l’observation. Les ports **18080**, **11883** et **18025** ont pu être ouverts et libérés par l’essai. Aucun conteneur existant n’a été modifié. |
| Secrets et Compose | `scripts/Initialize-Dev.ps1`, `docker compose --profile dev config --quiet`, inspection de la configuration résolue | Création de `.env` local, réutilisé au second passage. Huit services, image unique pour les deux processus Core, trois ports de bouclage, réseau PostgreSQL absent de la Gateway. Syntaxe des scripts PowerShell valide. |
| Installation et lint backend | `uv sync --locked`, `uv run --locked ruff check .`, `uv run --locked ruff format --check .` | Installation avec Python 3.12.16, lint et format valides. |
| Tests Core | `uv run --locked --directory apps/core-api python -m pytest -q` | **7 réussis**. Sondes API et Worker, cas dégradé et schéma OpenAPI. |
| Tests Gateway | `uv run --locked --directory apps/protocol-gateway python -m pytest -q` | **9 réussis**. Registre via métadonnées d’entry point, doublon, compatibilité, cycle de vie, dégradation et routage d’enveloppes. |
| Migration | `alembic upgrade head --sql`, `alembic downgrade 0001_foundation:base --sql` depuis le Core via uv | SQL de montée et de retour arrière généré. Après démarrage Docker, `alembic current --check-heads` a confirmé `0001_foundation (head)` sur PostgreSQL. |
| Installation et build frontend | `npm ci --no-audit --no-fund`, `npm run build` depuis `apps/frontend` | Build Angular de production vérifié avec le lockfile et reproduit dans l’image Linux. Bundle initial local de **449,28 kB**. |
| Audit npm | `npm audit --json`, `npm audit --omit=dev --audit-level=moderate` | **0** alerte dans les dépendances de production. **11** dans l’arbre complet, dont **1 élevée** sur `tar` et **10 modérées** dans l’outillage npm/CLI. Le builder et la CLI ont été mis à jour dans la branche Angular 21. Le correctif global proposé par npm implique une rétrogradation majeure de la CLI. |
| Build Docker | `docker compose --profile dev build` | Refus sur le fichier `buildx\.lock`. Nouvel essai avec une configuration CLI temporaire, puis refus au ping de `dockerDesktopLinuxEngine`. |
| Démarrage depuis le terminal Codex | `docker compose --profile dev up -d --no-build --wait --wait-timeout 30` | Refus d’accès à `dockerDesktopLinuxEngine` avant démarrage. L’exécution hors sandbox est désactivée pour ce terminal. |
| Build et démarrage Docker de la pile | `.\scripts\Start-Dev.ps1` depuis Windows PowerShell 5.1 de l’utilisateur | Le journal fourni confirme le build des trois images en **140,1 s**. Les **8** conteneurs ont atteint l’état `healthy`. Le Core API et le Worker utilisent tous deux `weconnect-core:dev`. |
| Recette depuis PowerShell | `.\tests\integration\Test-Dev.ps1`, appelé par le script de démarrage | Trois sondes de disponibilité **HTTP 200**, requête Angular et contrat OpenAPI valides, Alembic à la révision **0001_foundation**, publication MQTT authentifiée acceptée et tentative anonyme refusée. Mailpit joignable en HTTP et réponse SMTP positive depuis le Worker. |
| Sondes et routes de la pile démarrée | `Invoke-WebRequest`, `Invoke-RestMethod` | **200** pour les trois sondes de vivacité, les trois sondes de disponibilité et l’alias versionné du Core. **200** pour `/etat`, le schéma OpenAPI et Mailpit `/readyz`. **404** sur les chemins contrôlés `/api/v1/internal/device-config` et `/iot/v1/telemetry`. |
| Nginx et dégradation hors Compose | `nginx -t` (Nginx Windows 1.30.2), sondes HTTP via un proxy local de vérification | Configuration du dépôt valide. Les processus Uvicorn natifs ont répondu **200** en vivacité et **503** en disponibilité lorsque PostgreSQL et/ou Redis étaient injoignables. |
| Console dans le navigateur | Visite de `/etat` sur la pile Docker et action **Actualiser** | **3/3** services disponibles et horodatage mis à jour. Mise en page contrôlée sur ordinateur et à **375 px** sans débordement horizontal. |

### Recette et URL locales

| Service | Accès vérifié | Résultat |
|---|---|---|
| Frontend Nginx | http://127.0.0.1:18080/etat | Image construite, HTTP 200 et console vérifiée dans le navigateur |
| Core API | http://127.0.0.1:18080/health/ready | HTTP 200, PostgreSQL et Redis disponibles, migration confirmée |
| Core Worker | http://127.0.0.1:18080/health/worker/ready | HTTP 200 et processus distinct en état `healthy` |
| Protocol Gateway | http://127.0.0.1:18080/health/gateway/ready | HTTP 200 avec Redis disponible |
| PostgreSQL et Redis | `postgres:5432`, `redis:6379` | Conteneurs `healthy`, dépendances confirmées par les sondes, ports non publiés |
| Mosquitto | mqtt://127.0.0.1:11883 | Publication technique acceptée et connexion anonyme refusée |
| Mailpit | http://127.0.0.1:18025 et `mailpit:1025` | HTTP 200 et réponse SMTP 250 depuis le Worker |

```powershell
Set-Location 'C:\Users\Utilisateur\Desktop\Weconnect'
.\scripts\Start-Dev.ps1
.\tests\integration\Test-Dev.ps1
```

`Start-Dev.ps1` inclut le test d’intégration. La seconde commande de script permet de rejouer la recette sur des services déjà démarrés. Le workflow CI est configuré pour les mêmes vérifications. Il n’a pas été exécuté sur GitHub dans cette session. Les huit conteneurs WEConnect ont été laissés en cours d’exécution pour la revue.

### Prochain jalon

Revue architecturale du Sprint 0. Le point de vigilance restant concerne les alertes npm de l’outillage de build. Après validation, le lot identité/RBAC introduira les comptes ADMIN et CLIENT, Argon2id, les sessions révocables, l’isolation des ressources et les profils versionnés.

## 5 décembre 2026 · Sprint 1 — Identité, accès et profils

Branche `feature/sprint-1-identity-access` créée depuis `80acf45`, commit visé par le tag annoté `v0.1.0`.

### Réalisations du Sprint 1

- Modules Core `auth`, `users` et `device_profiles`. Connexion, déconnexion, JWT d’accès, refresh HttpOnly rotatif, Argon2id, contrôle d’origine, plafonnement des tentatives via Redis et révocation dès le prochain accès API. L’administration crée uniquement des comptes CLIENT. L’amorçage du premier ADMIN se fait dans un terminal interactif.
- Gestion du profil personnel, des coordonnées et du mot de passe. Suspension et changements sensibles révoquent toutes les sessions du compte. Un rejeu de refresh révoque sa famille. Le JWT conserve une durée de 15 minutes et la famille une échéance absolue de sept jours.
- Catalogue public ADMIN et profils privés isolés par propriétaire. Les mesures et commandes sont typées et leurs contraintes sont validées. Les définitions sont immuables par version. Une nouvelle version reçoit ses propres identifiants et l’archivage conserve ses données. Les routes ajoutées figurent dans OpenAPI.
- Navigation et écrans Angular pour la connexion, les espaces ADMIN et CLIENT, les comptes clients, le profil personnel et le catalogue. Les formulaires utilisent les vrais endpoints.
- Migration réversible `0002_identity_profiles`, préservation des volumes du Sprint 0 et ajout local de `JWT_SECRET`. Le lancement Compose vérifie aussi les refus HTTP sur les routes privées et le rafraîchissement sans origine.
- CI enrichie d’un PostgreSQL de test jetable pour contrôler la montée, le retour arrière et la cohérence Alembic. Cas concurrents des sessions et des versions testés avec PostgreSQL.

### Vérifications du Sprint 1

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Branche et tag | `git branch --show-current`, `git rev-parse --short HEAD`, `git rev-parse --short 'v0.1.0^{}'` | Branche Sprint 1, base `80acf45`. |
| Dépendances | `uv sync` puis exécutions avec `--locked` | Argon2-cffi 25.1.0, PyJWT 2.15.1, email-validator 2.4.0 et aiosqlite 0.22.1 pour les tests, verrouillés dans `uv.lock`. |
| Tests locaux et lint | `uv run --locked ruff check .`, `uv run --locked ruff format --check .`, Pytest depuis Core et Gateway | Lint et format valides. **29 réussites** et **2 scénarios PostgreSQL ignorés** sur SQLite. Gateway **9 réussites**. |
| Build frontend | `npm run build` depuis `apps/frontend` | Production compilée. Bundle initial de **465,13 kB**. |
| PostgreSQL isolé | Alembic et Pytest Core sur PostgreSQL **17.10**, avec `WE_CONNECT_TEST_DATABASE_URL` | **31 réussites**, dont les deux scénarios concurrents. `upgrade 0001_foundation`, `upgrade head`, `check`, `downgrade 0001_foundation`, nouvelle montée et confirmation de la révision de tête valides. Le premier amorçage ADMIN réussit, le second réutilise le compte existant. |
| Alembic hors ligne | `alembic upgrade head --sql`, `alembic downgrade 0002_identity_profiles:0001_foundation --sql` | SQL PostgreSQL généré, avec JSONB et index unique de session active. |
| Parcours navigateur isolé | Chromium et Playwright, build Angular et API Core, SQLite jetable et double du limiteur Redis | Connexions ADMIN et CLIENT, création d’un client, profil public avec mesure et paramètre typés, création d’une version, redirection depuis l’administration, création et archivage d’un profil privé et contrôle à 375 px réussis. |
| Configuration Nginx et CI | `nginx -t` (1.30.2) et `actionlint` (1.7.11) | La configuration Nginx et le workflow sont valides. GitHub Actions n’a pas exécuté ce workflow pendant la session. |
| Docker Compose | `.\scripts\Initialize-Dev.ps1`, `docker compose --profile dev config --quiet`, `docker compose --profile dev build` | La configuration valide les huit services. Le terminal Codex ne peut pas accéder directement à Docker Desktop. |
| Déploiement Docker du Sprint 1 | `Start-Dev.ps1` depuis Windows PowerShell, sortie fournie par l’utilisateur | Les trois images ont été construites en **22,8 s**. Les huit conteneurs sont `healthy`. Alembic confirme `0002_identity_profiles (head)`. La recette a vérifié le refus des connexions MQTT anonymes, la publication authentifiée et le SMTP de Mailpit. |
| Contrôle HTTP de la pile déployée | `Invoke-WebRequest`, `Invoke-RestMethod` sur `127.0.0.1` | Core **0.2.0**, OpenAPI à jour, trois sondes et page de connexion en **200**, comptes et profils sans jeton en **401**. Renouvellement sans origine en **403**, avec origine autorisée et sans cookie en **401**. Mailpit disponible en HTTP. |

### URL et périmètre suivant

- Connexion sur http://127.0.0.1:18080/connexion. Pour un environnement sans compte ADMIN, la commande interactive d’amorçage est documentée dans `README.md`.
- Contrat OpenAPI sur http://127.0.0.1:18080/api/v1/openapi.json.
- Les lots suivants prendront en charge les équipements, les clés d’appareil, les adaptateurs MQTT/HTTP et la télémétrie. L’expiration et la suppression planifiée des anciens enregistrements de refresh sont distinctes. L’expiration est appliquée côté serveur à chaque vérification, et le nettoyage périodique reste à planifier.

## 5 décembre 2026 · Correction des interfaces avant le Sprint 2

Branche `fix/auth-layout-admin-supervision` créée depuis le Sprint 1 intégré sur `main` (`ddce706`).

- `AuthLayout` isole la connexion du layout authentifié. La racine ouvre l’espace utilisateur ou renvoie vers la connexion. L’ancien chemin `/etat` redirige vers la supervision réservée aux administrateurs.
- L’espace ADMIN regroupe l’état du Core, du Worker et de la Gateway ainsi que le téléchargement OpenAPI. Le Core contrôle le rôle et la session sur `GET /api/v1/admin/health` et `GET /api/v1/openapi.json`. Les requêtes sans session ou provenant d’un compte CLIENT reçoivent respectivement `401` et `403`.
- Les sondes Docker gardent leurs chemins internes. Nginx refuse les anciennes URL publiques des sondes détaillées. Le script de recette appelle la disponibilité directement dans chaque conteneur et vérifie l’absence d’exposition depuis le port web.
- Le Sprint 2 et les volumes de développement sont hors de cette correction.

| Vérification | Résultat |
|---|---|
| Pytest Core avec PostgreSQL 17.10 | **35 réussites**. Vérification des accès ADMIN/CLIENT, rapports dégradés et injoignables, contrat OpenAPI, tests d’identité/profils et scénarios concurrents. Migrations Alembic vérifiées dans une base isolée. |
| Pytest Gateway | **9 réussites**. |
| Build Angular et navigateur isolé | Build réussi. Connexion sans sidebar sur ordinateur et à 375 px, accès ADMIN et téléchargement OpenAPI, redirection CLIENT, création de compte et profils versionnés vérifiés. |
| Nginx et Compose | `nginx -t`, `docker compose --profile dev config --quiet` et analyse du script PowerShell réussis. Nginx natif a confirmé les refus sur les anciennes sondes et sur les deux routes administratives sans session. |
| Déploiement sur la pile Docker active | `Start-Dev.ps1` exécuté depuis le PowerShell Windows de l’utilisateur. Construction terminée en **85,3 s**, huit conteneurs `healthy`, trois sondes internes disponibles et révision `0002_identity_profiles (head)` confirmée. Mosquitto a accepté la publication authentifiée et refusé la connexion anonyme. Mailpit est joignable en HTTP et SMTP. |
| Contrôle HTTP après déploiement | Vérifications directes sur `127.0.0.1:18080`. Connexion **200**, supervision et OpenAPI sans session **401**, anciennes sondes détaillées **404**, sonde Nginx **204**. Les API utilisateurs et profils répondent toujours **401** sans session. |


## 5 décembre 2026 · Sprint 2 — Gestion générique des équipements

Branche `feature/sprint-2-device-management` issue de `v0.2.0` (`ddce706)). Elle reprend les modifications locales de la correction AuthLayout et supervision ADMIN.

### Réalisations

- Module `devices` avec enregistrement, recherche, filtrage, pagination, inventaire ADMIN, édition et archivage. Chaque équipement référence précisément une version de profil et relève de la session de son propriétaire.
- Modules `protocols` et `device_credentials` avec validation par schéma, catalogue réel du Gateway, rotation transactionnelle, empreinte de secret et vérification interne authentifiée. L’état de connexion dérive de la dernière activité authentifiée et du délai d’inactivité.
- Audit des opérations sensibles sur les sessions, les comptes, les équipements et le catalogue. Outbox PostgreSQL transactionnelle, contrats v1 et publication Redis avec reprise et déduplication.
- Console Angular avec liste et détail CLIENT, assistant de création en cinq étapes, affichage du secret à l’émission et inventaire ADMIN. La connexion et la supervision gardent leurs mises en page distinctes.
- Migration `0003_device_management`, contrat OpenAPI Core **0.3.0**, et [ADR](decisions/0002-registration-and-gateway-sync.md). [Modèle relationnel et dictionnaire](architecture/device-registry.md), [diagramme de classes](uml/device-registry.puml), [séquence d’enregistrement](uml/device-registration.puml) et [matrice de recette](recipes/sprint-2.md).

### Vérifications exécutées

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Lint et format | `ruff check .`, `ruff format --check .` | Conformes. |
| Core et Gateway | `python -m pytest -q --tb=short` dans chaque service | **43 tests Core** avec PostgreSQL 17.10, dont trois scénarios concurrents, et **10 tests Gateway**. Sur SQLite, **40 réussites** et **3 scénarios PostgreSQL ignorés**. |
| Montée et retour arrière | `alembic upgrade 0001_foundation`, `upgrade head`, `check`, `downgrade 0002_identity_profiles`, `upgrade head`, `current --check-heads` | Réussis sur PostgreSQL jetable. Aucun écart entre modèles et migration. Amorçage ADMIN vérifié deux fois. |
| Angular et navigateur | `npm run build`, Chromium et Playwright avec Angular, Nginx natif et Core sur une base jetable | Build de **465,29 kB** initial. Connexion des deux rôles, OpenAPI, profils versionnés, assistant dynamique, rotation, édition, archivage et inventaire vérifiés. Contrôle de largeur à 375 px. |
| Docker Compose | `docker compose --profile dev config --quiet`, `build`, `up -d --build --wait --wait-timeout 180`, `ps` | Trois images construites, huit conteneurs WEConnect sains. PostgreSQL, Redis, Mosquitto et Mailpit ont conservé leurs conteneurs. Révision active `0003_device_management (head)`. |
| Contrôles dans Docker | `docker compose exec`, sondes Python et requêtes HTTP à Nginx sur le réseau Docker | Disponibilité des trois services Python, refus HTTP sur l’API privée, contrat de service du Gateway avec jeton et registre vide confirmé, déduplication Redis sur un stream jetable, MQTT authentifié accepté et anonyme rejeté, HTTP et SMTP Mailpit accessibles. |
| Exécution groupée du script PowerShell | `Start-Dev.ps1`, `Test-Dev.ps1` | Le terminal Codex refuse l’accès au moteur Docker depuis les scripts et n’atteint pas le port Windows. Le déploiement et les vérifications de service ont abouti par commandes Compose directes. Le script de recette passe l’analyse syntaxique PowerShell. |

### Accès locaux et suite

- [Connexion](http://127.0.0.1:18080/connexion) et [Mes équipements](http://127.0.0.1:18080/equipements) pour un compte CLIENT.
- [Inventaire](http://127.0.0.1:18080/administration/equipements), [Protocoles](http://127.0.0.1:18080/administration/protocoles) et [Supervision technique](http://127.0.0.1:18080/administration/supervision) pour le rôle ADMIN.
- [Mailpit](http://127.0.0.1:18025/) et Mosquitto sur `127.0.0.1:11883`. La publication de la sonde vérifie le broker. Les équipements enregistrés restent en attente d’une activité authentifiée tant que les adaptateurs et le provisioning ne sont pas déployés.

La branche est prête pour la revue du Sprint 2. Le Sprint 3 prendra en charge les adaptateurs, la consommation des changements de configuration et l’activité réelle.

## 6 décembre 2026 · Sprint 3 — Télémétrie MQTT et HTTP

Branche `feature/sprint-3-telemetry`. Le Sprint 2 était encore en modifications locales. Son état a été sauvegardé dans une archive de travail avant la création de la branche et son code a été repris. Le déploiement local conserve les volumes WEConnect et les ports `18080`, `11883` et `18025`.

### Réalisations

- Les distributions `weconnect-http` et `weconnect-mqtt` sont installées dans la Gateway et découvertes via le SDK. HTTP valide le jeton de chaque équipement. Mosquitto applique une ACL par équipement et vérifie la révocation auprès du Core à chaque publication.
- Le Gateway normalise les lots dans `iot.ingress`. Le Worker valide les mesures par profil, persiste les lots valides et leur état de traitement, puis publie `telemetry.validated` via l’outbox. Les valeurs refusées sont exclues de l’historique. L’activité repose sur la réception authentifiée d’un lot valide.
- La fiche Angular présente les dernières valeurs et l’historique paginé, suit les changements via un WebSocket à ticket unique et actualise l’état de connexion. L’isolation CLIENT porte sur la lecture et l’abonnement.
- La migration `0004_telemetry` ajoute `telemetry_records` et `processed_events`. Le contrat Core passe en **0.4.0**. Voir l’[ADR de collecte](decisions/0003-telemetry-ingress.md), la [recette](recipes/sprint-3.md) et le [simulateur](../simulators/README.md).

### Vérifications exécutées

| Suite | Commande ou méthode | Résultat |
|---|---|---|
| Dépendances et qualité | `uv sync`, `uv lock --check`, `ruff check .`, `ruff format --check .` | Dépendances verrouillées. Paho MQTT 2.1.0, WebSockets 16.1.1. Lint et format valides. |
| Core et Gateway | `python -m pytest -q --tb=short` dans chaque service | **45 tests Core sur PostgreSQL 17.10**, **11 Gateway**. Sur SQLite, **42 réussites** et **3 tests concurrents réservés à PostgreSQL**. |
| Alembic | Montée de `0001_foundation` à la tête, `alembic check`, retour à `0003_device_management`, remontée et `current --check-heads` | Réussis sur PostgreSQL jetable, modèles synchronisés. Révision `0004_telemetry (head)` confirmée aussi sur la pile de développement. |
| Angular | `npm run build`, Chromium et Playwright sur une pile Docker jetable | Bundle initial **465,34 kB**. Connexion CLIENT, assistant, secret à affichage unique, mesure HTTP affichée par WebSocket et états **En attente**, **En ligne**, **Hors ligne** vérifiés. Contrôle à 375 px réussi. |
| Recette de bout en bout | `python tests/integration/Test-Telemetry.py` sur une pile Docker isolée | HTTP et MQTT authentifiés, lot hors borne exclu de l’historique, répétition dédupliquée, accès du second client refusé, ticket rejoué refusé, ACL MQTT et rotation vérifiées. Le compte suspendu perd son accès HTTP IoT et son WebSocket. |
| Déploiement | `docker compose --profile dev config --quiet`, `build`, `up -d --wait --wait-timeout 180`, `ps` | Quatre images construites, huit conteneurs WEConnect sains, ports et volumes préservés. |
| Vérifications locales | Requêtes HTTP sur `127.0.0.1:18080` et `docker compose --profile dev exec` | **13 contrôles HTTP** réussis, trois sondes internes disponibles, deux plugins disponibles, sonde MQTT authentifiée et connexion anonyme refusée, Mailpit disponible en HTTP et SMTP. `Start-Dev.ps1` a rencontré un refus d’accès à Docker dans le terminal Codex. Le déploiement a abouti via Compose direct. |

### Accès et suite

[Connexion](http://127.0.0.1:18080/connexion), [Mes équipements](http://127.0.0.1:18080/equipements) et [Protocoles ADMIN](http://127.0.0.1:18080/administration/protocoles). Le benchmark de charge du broker reste au lot qualité. Les commandes et leurs ACK applicatifs restent au sprint suivant. Les changements sont locaux pour la revue.

## 6 décembre 2026 · Sprint 4 — Commandes MQTT et HTTP

Les Sprints 2 et 3 ont été publiés sur leurs branches GitHub respectives aux commits `2420c3f` et `570468a`. Le Sprint 4 part du Sprint 3 sur `feature/sprint-4-device-commands`. La branche `main` est restée à `ddce706`.

### Réalisations

- Commandes manuelles par profil et propriétaire avec paramètres typés, référence d’envoi idempotente, historique, échéance et audit. Migration additive `0005_commands` et OpenAPI Core **0.5.0**.
- Distribution via l’outbox et les flux Redis `iot.commands` et `iot.acks`. Polling HTTP durable, MQTT QoS 1 avec échéance et ACL par appareil, traitement transactionnel des ACK et expiration sans écrasement d’un état terminal.
- Formulaire Angular construit à partir du profil, confirmation d’envoi, historique paginé et mises à jour WebSocket. Actionneur de démonstration avec état et déduplication persistés localement.
- Voir l’[ADR des commandes](decisions/0004-command-dispatch-and-ack.md), la [recette](recipes/sprint-4.md) et le [simulateur](../simulators/README.md).

### Vérifications exécutées

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Ruff et build | `ruff check .`, `ruff format --check .`, `npm run build` | Conformes. Build Angular initial de **465,36 kB**. |
| Pytest | `python -m pytest -q --tb=short` par service | **47 tests Core sur PostgreSQL 17.10**, **11 tests Gateway**, **44 réussites et 3 tests PostgreSQL ignorés sur SQLite**. |
| Migrations | Montée Alembic, `alembic check`, retour à `0004_telemetry`, remontée | Réussis sur PostgreSQL jetable. Tête `0005_commands` vérifiée également sur la pile locale. |
| Recette Docker isolée | `Test-Commands.py` et `Test-Telemetry.py` | ACK applicatifs HTTP et MQTT, résultat d’échec, idempotence, ACL, accusé étranger refusé, expiration, accusé tardif, WebSocket et non-régression de la télémétrie. |
| Chromium | Playwright, Angular et API sur la pile isolée | Envoi depuis la fiche, états **En attente**, **Transmise**, **Confirmée** et affichage à 375 px. |
| Console et routes locales | `docker compose --profile dev up -d --build --wait --wait-timeout 180`, `ps`, requêtes HTTP, contrôle OpenAPI | Huit conteneurs sains. Page de connexion en **200**, accès non authentifié aux commandes en **401**, route interne via Nginx en **404**. Les 2 comptes, 3 profils, 4 équipements et 37 mesures de démonstration sont toujours présents. |

Le Sprint 4 a été déployé sur [WEConnect](http://127.0.0.1:18080/connexion). Le Dashboard Studio fait l’objet du Sprint 5.

## 7 décembre 2026 · Sprint 5 — Dashboard Studio

Branche de livraison `feature/sprint-5-dashboard-studio`. Elle prolonge le Sprint 4, dont un instantané local a été conservé.

- Espace client avec création, édition, lecture et suppression des tableaux. L’éditeur conserve la grille, les tailles, les titres, les paramètres et les liaisons. Huit widgets sont disponibles, dont la carte GPS avec fond mondial local.
- Mesures et états lus depuis le Core. Notifications WebSocket étendues au tableau, avec relecture HTTP filtrée par propriétaire et actualisation périodique. Envoi confirmé depuis les widgets de commande, contrôle de la révision et acquittements du circuit IoT existant.
- Espace administrateur avec comptage des tableaux, widgets et propriétaires. Migration additive `0006_dashboard_studio` et contrat OpenAPI Core **0.6.0**.
- Voir la [recette du Sprint 5](recipes/sprint-5.md) et l’[ADR Dashboard Studio](decisions/0005-dashboard-studio.md).

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Contrôles de code et build | `ruff check .`, `ruff format --check .`, `npm run build` | Ruff conforme et build Angular réussi. Le chargement initial représente **485,48 kB**. |
| Tests automatisés | `python -m pytest -q --tb=short` pour le Core, `python -m pytest -q` pour le Gateway | **49 réussites sur PostgreSQL 17.10**, **11 réussites Gateway**. |
| Alembic | `upgrade head`, `check`, `downgrade 0005_commands`, `upgrade head`, `current --check-heads` | Aller-retour réussi sur une base jetable. Tête `0006_dashboard_studio` vérifiée aussi sur la pile locale. |
| Intégration Docker | `python tests/integration/Test-Telemetry.py`, `python tests/integration/Test-Commands.py` | Recettes HTTP et MQTT réussies sur une pile isolée. Télémétrie, isolation, ACK, idempotence et expiration vérifiés. |
| Chromium | Playwright, build Angular et services réels sur la pile isolée | Huit widgets configurés. Dépôt depuis la palette, déplacement, redimensionnement, sauvegarde, rechargement, suppression, rendu des courbes, jauges et positions GPS, mise à jour WebSocket et envoi des trois types de commandes contrôlés. Lecture à 375 px, compteurs ADMIN, tableau privé refusé à l’administrateur et contrat OpenAPI 0.6.0 vérifiés. |
| Déploiement local | `docker compose --profile dev up -d --build --wait --wait-timeout 180`, `ps`, requêtes HTTP, comptage PostgreSQL | Huit conteneurs WEConnect sains. Interface et fond mondial en **200**, API privée sans session en **401**, route interne en **404**. La base locale conserve **1 administrateur, 1 client, 3 profils, 4 équipements et 37 mesures**. |

Accès locaux · [Connexion](http://127.0.0.1:18080/connexion), [tableaux client](http://127.0.0.1:18080/tableaux), [supervision administrateur](http://127.0.0.1:18080/administration/tableaux) et [Mailpit](http://127.0.0.1:18025/). Le broker MQTT écoute sur `127.0.0.1:11883`. La pile Docker isolée a été arrêtée après les tests.

Aucun blocage ouvert. Le fond cartographique est à l’échelle mondiale. La recette utilisateur a été validée le 7 décembre 2026. Le prochain lot de la roadmap porte sur les règles ECA et les notifications.

## 7 décembre 2026 · Sprint 6 — Automation Studio

La branche `feature/sprint-6-automation-studio` prolonge le Sprint 5 publié au commit `3797776`.

- Éditeur **QUAND / SI / ALORS** avec mesures typées du profil, conditions ET/OU et plusieurs actions. Activation explicite, réarmement après une mesure fausse, temporisation et déduplication des exécutions. Dry Run avec résultat par condition, sans mutation ni envoi.
- Traitement du flux Redis `telemetry.validated`, commande interprotocole par le circuit d’ACK du Sprint 4, historique de la configuration et des résultats par action. Isolation par propriétaire, statut du compte réévalué avant exécution et mise en pause des règles concernées lors d’un archivage ou d’une suspension.
- Alertes internes via WebSocket, compteur et état lu/non lu. E-mails SMTP vers l’adresse attestée par l’administrateur, avec trois tentatives au plus, traçage des résultats et arrêt en cas d’incertitude. La recette SMTP utilise Mailpit.
- Migration additive `0007_automation`, contrat OpenAPI Core **0.7.0** et supervision des compteurs de règles. [Recette](recipes/sprint-6.md) · [ADR](decisions/0006-automation-studio.md)

| Vérification | Commandes ou méthode | Résultat |
|---|---|---|
| Validation et build | `ruff check .`, `ruff format --check .`, `git diff --check`, `docker compose --profile dev config --quiet`, `npm run build` dans l’image | Conformes. Build Angular initial de **488,45 kB**. |
| Suite Core et Gateway | `python -m pytest -q --tb=short` sur PostgreSQL 17.10 et `python -m pytest -q` dans le Gateway | **52 tests Core** et **11 tests Gateway** réussis. Les cas d’automatisation vérifient aussi les effets du renommage, les erreurs SMTP et l’isolement. |
| Migrations | Montée depuis la fondation, `alembic check`, retour à `0006_dashboard_studio`, remontée | Réussis sur PostgreSQL jetable. La pile locale est à `0007_automation`. |
| Intégration Docker | `python tests/integration/Test-Automation.py`, `Test-Telemetry.py`, `Test-Commands.py` | Mesure MQTT → règle → commande HTTP acquittée, alerte WebSocket, Mailpit, accès inter-comptes refusé, réarmement et déduplication vérifiés. Recettes HTTP et MQTT précédentes réussies. |
| Chromium | Playwright sur la pile isolée | Création no-code, Dry Run, activation, alerte, lecture à 375 px, historique, mise en pause et supervision agrégée. Recette du Dashboard Studio également réussie. |
| Déploiement local | `docker compose --profile dev up -d --build --wait --wait-timeout 180`, `alembic current --check-heads`, HTTP, comptage PostgreSQL | Huit services sains. Pages en **200**, API privée sans session en **401**, sonde interne via Nginx en **404**. Les **2 comptes, 3 profils, 4 équipements, 37 mesures et 1 tableau** du client ont été conservés. |

[Automatisations](http://127.0.0.1:18080/regles) · [Notifications](http://127.0.0.1:18080/notifications) · [Supervision](http://127.0.0.1:18080/administration/regles) · [Mailpit](http://127.0.0.1:18025/)

La recette utilisateur du Sprint 6 a été validée le 7 décembre 2026. Le SMTP externe reste à vérifier avec le serveur et les adresses de l’environnement cible. La suite de la roadmap prévoit l’intégration des scénarios de démonstration.

### Correctif de session entre onglets

Le rechargement d’un onglet client pouvait restaurer la session administrateur ouverte entre-temps. Le navigateur partageait le cookie de renouvellement entre les deux connexions. Une connexion de la console possède désormais un identifiant aléatoire conservé par l’onglet. Le serveur utilise cet identifiant pour sélectionner son cookie HttpOnly. Le jeton d’accès reste en mémoire et la rotation du renouvellement reste gérée par le Core. Les onglets ouverts avant le correctif nécessitent une reconnexion.

Chromium a reproduit le basculement avant correction. Après correction, la recette a vérifié les deux rôles dans la même fenêtre, les rechargements simultanés, une réponse authentifiée du centre Notifications et la déconnexion isolée. Les **20 tests ciblés** sur SQLite couvrant l’identité, les règles et les tableaux ont réussi, ainsi que les **18 tests d’identité et de concurrence** sur PostgreSQL. La console locale a été redéployée avec `docker compose -p weconnect --profile dev up -d --no-build --wait --wait-timeout 120`. Les huit services sont sains et les comptes, équipements et la règle du client sont présents.

## 8 décembre 2026 · Sprint 7 — Intégration

La branche `feature/sprint-7-integration` part du Sprint 6 publié au commit `8245834`.

- Trois simulateurs de démonstration utilisent les parcours IoT habituels. La serre MQTT déclenche une commande à la prise HTTP, qui publie son état après acquittement. Le traceur MQTT alimente la carte GPS avec ses positions successives.
- **Audit et livraisons** présente aux administrateurs un journal filtrable et des compteurs agrégés d’alertes internes et d’e-mails. Le journal expose l’heure, l’action, le résultat et les identifiants de trace. L’accès est contrôlé par le Core. Le contrat OpenAPI Core passe à **0.8.0** et la tête Alembic reste à `0007_automation`.
- Le consommateur des règles borne les échecs persistants et conserve la référence de l’événement dans `core.rules.dead`. Le plugin de recette est découvert via le SDK dans une image Gateway dédiée, avec schéma exposé et désactivation par défaut.
- [Recette de démonstration](recipes/sprint-7.md) · [ADR d’intégration et d’audit](decisions/0007-integration-et-audit.md) · [Simulateurs](../simulators/README.md)

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Qualité et build | `ruff check .`, `ruff format --check .`, `git diff --check`, `docker compose config --quiet`, `npm run build` dans l’image | Contrôles conformes. Bundle Angular initial de **490,09 kB**. |
| Core et Gateway | `python -m pytest -q --tb=short` sur PostgreSQL 17.10 pour le Core, `python -m pytest -q` pour le Gateway | **55 tests Core** et **11 tests Gateway** réussis. |
| Base de données | `alembic upgrade head`, `alembic check`, `alembic downgrade 0006_dashboard_studio`, `alembic upgrade head` | Aller-retour réussi en recette. Tête `0007_automation` confirmée localement avec `alembic current --check-heads`. |
| Intégration | `Test-Demonstrations.py`, `Test-Telemetry.py`, `Test-Commands.py`, `Test-Automation.py` | Parcours MQTT et HTTP, ACK, alerte WebSocket, Mailpit, données GPS, rôles et découverte du plugin vérifiés sur une pile isolée. |
| Interface | `node tests/e2e/Test-Operations.cjs` et recette Dashboard Studio sur Chromium | Audit, filtres, accès ADMIN et refus CLIENT testés. Deux sessions simultanées conservent leur rôle après rechargement. Affichage à 375 px vérifié. |
| Reprise | Redémarrage du worker et rejeu d’un événement Redis en recette. Arrêt temporaire et redémarrage de Mailpit en recette. | Une exécution et trois actions après rejeu, sans doublon. L’e-mail a été reçu dans Mailpit à la deuxième tentative. La télémétrie continuait pendant l’indisponibilité SMTP. |
| Déploiement local | `docker compose -p weconnect --profile dev up -d --build --wait --wait-timeout 180`, `ps`, contrôles HTTP et inventaire PostgreSQL | **8 services sains**. Console en **200**, API admin sans session en **401**, route interne via Nginx en **404**. Le Gateway local découvre HTTP et MQTT. La base locale contient **2 comptes, 3 profils, 6 équipements, 308 mesures, 1 tableau et 2 règles**. La pile de recette isolée a été arrêtée après les tests. |

[Connexion](http://127.0.0.1:18080/connexion) · [Audit et livraisons](http://127.0.0.1:18080/administration/audit) · [Mailpit](http://127.0.0.1:18025/). Le broker MQTT écoute sur `127.0.0.1:11883`.

La livraison SMTP a été vérifiée avec Mailpit. Le SMTP externe reste à valider dans l’environnement cible. La prochaine étape de la roadmap est **J19 — Qualité**, avec la mesure de charge Locust.

## 8 décembre 2026 · Sprint 8 — Qualité

La branche `feature/sprint-8-quality` part de `7af76a0`, instantané local du Sprint 7. La publication du Sprint 7 a été bloquée par l’accès aux identifiants Git de Windows et par un refus d’écriture du connecteur GitHub.

- Locust mesure le débit HTTP et MQTT, la livraison WebSocket et le CRUD des tableaux de bord sur une pile Docker jetable. Le test Chromium mesure l’envoi HTTP jusqu’à l’affichage de la valeur dans la fiche d’équipement. La requête de mesure PostgreSQL rapproche les acceptations de transport des mesures stockées, des décisions de règle et des réponses SMTP. [Commandes de la recette](recipes/sprint-8.md)
- Le relais d’outbox attend 100 ms lorsque sa file est vide et conserve une temporisation d’une seconde sur erreur de base. L’heure de décision de chaque règle est enregistrée après l’évaluation des conditions.
- La vérification SQL d’une session WebSocket intervient avant la livraison des événements de son abonnement. Les événements hors abonnement sont écartés avant cette requête. Les contrôles périodiques ferment les sessions révoquées même sans événement concerné.
- Tests négatifs ajoutés pour la validation télémétrique, les décisions du registre, les ACK de commandes et la révocation avant une livraison WebSocket. Locust et Coverage sont verrouillés dans `uv.lock`.

### Vérifications

| Vérification | Résultat |
|---|---|
| Qualité | `uv lock --check --offline`, `ruff check .`, `ruff format --check .`, `git diff --check` et validation Compose réussis. |
| Tests Core | **74 réussites** sur PostgreSQL 17.10. Migrations, cohérence Alembic, retour à `0006_dashboard_studio` et remontée à `0007_automation` vérifiés. |
| Tests Gateway | **28 réussites**, dont le refus en cas d’indisponibilité du registre, le contrôle du bénéficiaire de l’ACK et la reprise des messages. |
| Couverture | **93 %** des lignes cumulées des modules critiques du Core. Identité 82 %, équipements 97 %, télémétrie 96 %, commandes 98 %, règles 94 % et notifications 100 %. **89 %** des lignes du Gateway. Mesure Coverage avec `--concurrency=thread,greenlet`. |
| Non-régression | `Test-Telemetry.py`, `Test-Commands.py`, `Test-Automation.py`, `Test-Demonstrations.py` et `node tests/e2e/Test-Operations.cjs` ont réussi sur la pile isolée. |

### Charge mesurée

Docker Desktop Linux sous Windows, Python 3.12.16, PostgreSQL 17.10, 20 processeurs logiques et 15,45 Gio visibles dans Docker. Locust 2.48.0 s’exécute sur l’hôte. La charge utilise 50 équipements HTTP, 50 MQTT, 20 abonnements WebSocket et un acteur CRUD. Les durées de montée en charge sont comprises dans les moyennes sur chaque essai.

La mesure de référence sur le Sprint 7 a stocké **8 310 messages** en 90 secondes de recette, pour **91,1 messages/s** en moyenne et **100,3 messages/s** sur les dix dernières fenêtres à pleine charge. Le p95 des opérations CRUD est resté inférieur ou égal à **240 ms**. Le p95 des décisions de règle était de **974 ms**. Côté WebSocket, **590 observations MQTT** ont expiré ou restaient en attente à l’arrêt de Locust. Les messages correspondants ont été retrouvés en base après drainage de la file.

| Mesure après corrections retenues | Résultat |
|---|---|
| Télémétrie sur 65 s, montée incluse | **5 836 messages acceptés et stockés** après drainage. 2 921 HTTP et 2 915 MQTT sur 100 équipements actifs. **88,3 messages/s** en moyenne, **100,2 messages/s** sur les dix dernières fenêtres à pleine charge. Aucune erreur d’acceptation du transport. |
| Console HTTP | **120 ms** au p95 pour l’acceptation et **310 ms** pour l’événement WebSocket. **930 ms** au p95 de l’envoi à l’affichage dans Chromium, sur 20 mesures pendant la charge. |
| CRUD des tableaux | **160 ms** au plus parmi les p95 des quatre opérations, avec 49 échantillons par opération. |
| Automatisation et e-mail | **146,4 ms** au p95 de réception à décision, sur cinq déclenchements. **138 ms** au p95 de création à acceptation SMTP, sur cinq livraisons confirmées dans Mailpit. |
| Temps réel MQTT | PUBACK à **350 ms** au p95. WebSocket à **11 s** au p95 en incluant les délais d’attente du test. **394 observations** ont expiré ou restaient en attente à la fin. Toutes les mesures ont été retrouvées en base. L’objectif d’une seconde reste ouvert pour ce parcours à pleine charge. |

La piste de files MQTT parallèles, avec PUBACK émis dans l’ordre des PUBLISH et filtrage WebSocket côté Core, a aussi produit **11 s** au p95 de réception MQTT. Les résultats de référence du Sprint 8 utilisent le Gateway du Sprint 7 et les corrections du Core.

Le Core corrigé a été déployé sur la pile locale avec `docker compose -p weconnect --profile dev up -d --no-build --wait --wait-timeout 120`. Les huit services sont sains, Alembic confirme `0007_automation`, et la base contient toujours 2 comptes, 3 profils, 6 équipements, 308 mesures, 1 tableau et 2 règles. La connexion répond en 200, l’audit sans session en 401 et les routes internes en 404. La pile de recette a été arrêtée. [Console](http://127.0.0.1:18080/connexion) · [Mailpit](http://127.0.0.1:18025/)

Le prochain lot couvre le cahier des charges final, l’UML, le rapport et la répétition de démonstration. Le SMTP externe et la latence MQTT de bout en bout à pleine charge restent à vérifier sur l’environnement cible.

## 8 décembre 2026 · Sprint 9 — Livraison

La branche locale `feature/sprint-9-delivery` reprend le commit `7af76a0` et le travail du Sprint 8 encore présent dans le dossier de travail. [Dossier de livraison](livraison/README.md)

- Cahier des charges v3.0 avec traçabilité T01 à T12, résultats de charge et conditions pour une exposition externe. L’architecture décrit les appels internes effectivement utilisés et le contrat OpenAPI 0.8.0.
- Sept sources UML et leurs rendus SVG couvrent les acteurs, les composants, les équipements, les règles et les séquences. Les sources académiques restent dans `documentation/`.
- Rapport technique PDF A4 de cinq pages, avec source Markdown. Déroulé de soutenance, recette Docker reproductible et guide d’export/restauration PostgreSQL.

| Vérification | Commande ou méthode | Résultat |
|---|---|---|
| Core et Gateway | Pytest sur PostgreSQL 17.10 pour le Core, Pytest pour le Gateway | **74 tests Core** et **28 tests Gateway** réussis. Aller-retour Alembic `0006_dashboard_studio` → `0007_automation` et amorçage idempotent vérifiés. |
| Build et documents | `npm run build`, `ruff check .`, `ruff format --check .`, `git diff --check`, PlantUML `-tpng` et `-tsvg` | Build Angular réussi, bundle initial **490,09 kB**. Sept diagrammes rendus et cinq pages du PDF inspectées. |
| Répétition | `Test-Telemetry.py`, `Test-Commands.py`, `Test-Automation.py`, `Test-Demonstrations.py` sur le projet Compose `weconnect-sprint9-delivery` | Trois scénarios, ACK applicatifs, profils, isolation, Dry Run, notification, deux points GPS et sonde de plugin vérifiés. |
| Console | `node tests/e2e/Test-Operations.cjs` et parcours local Chromium du Studio | Sessions ADMIN/CLIENT, audit filtré, dépôt, déplacement, redimensionnement, sauvegarde, rechargement, carte, commandes et largeur de 375 px contrôlés. |
| SMTP et rejeu | `docker compose -p weconnect-sprint9-delivery stop mailpit`, redémarrage Mailpit et rejeu Redis après redémarrage du Worker | Une panne prolongée s’est clôturée par `FAILED` à la troisième tentative. Après un retour plus rapide de Mailpit, l’autre livraison est passée à `ACCEPTED` à sa deuxième tentative et a été reçue. Le rejeu a été acquitté avec **1 exécution et 3 actions**, sans doublon. |
| Restauration | `pg_dump -Fc`, `docker compose cp`, `createdb` et `pg_restore --exit-on-error --no-owner` | Inventaires identiques avant et après restauration dans `delivery_restore`. Révision `0007_automation`, **13 comptes, 12 équipements, 30 mesures, 10 commandes, 1 tableau, 4 règles et 8 notifications** de recette. |

La [console habituelle](http://127.0.0.1:18080/connexion) conserve ses 2 comptes, 6 équipements et 308 mesures. La pile jetable de livraison a été arrêtée après la recette. L’échantillon de charge du Sprint 8 fournit les mesures de capacité retenues. La latence WebSocket MQTT à pleine charge, le SMTP externe et la terminaison TLS sur l’environnement cible restent ouverts. Le dossier de livraison est disponible dans le dépôt local.


## 14 décembre 2026 · Refonte de l’interface

La branche locale `feature/ui-ux-refresh` regroupe les changements Angular. L’accueil client affiche les états et les équipements récents retournés par l’API. L’accueil administrateur présente l’inventaire et l’état des services. Le menu mobile se replie et se ferme avec Échap. Les filtres de l’inventaire sont conservés dans l’URL et les lignes se lisent en cartes sur téléphone.

Les formulaires de profils indiquent le format des clés et signalent les champs à corriger. L’assistant d’ajout masque le secret par défaut et propose de copier séparément le secret et l’identifiant. La simulation d’une règle explique comment déclencher une exécution réelle.

| Vérification | Résultat |
|---|---|
| Build | `node node_modules/@angular/cli/bin/ng.js build --progress=false` et construction de l’image de recette réussis. Bundle initial de **491,62 kB**. |
| Recette avec API et Docker | `node tests/e2e/Test-Operations.cjs` réussi. La recette Chromium du Studio a validé le déplacement et le redimensionnement des widgets, la sauvegarde, le rechargement, le graphique, la carte, le WebSocket et l’acquittement de commande. |
| Interface | `node tests/e2e/Test-Interface.cjs` réussi sur la pile Docker isolée. Connexion, télémétrie HTTP réelle, filtres après rechargement, navigation à 390 px, validation et enregistrement d’un profil, assistant et copie des identifiants vérifiés. |
| Automatisation | `.venv\Scripts\python.exe -X utf8 tests/integration/Test-Automation.py` réussi. Télémétrie MQTT, commande HTTP et ACK, alertes privées, WebSocket, e-mail Mailpit et simulation vérifiés. |
| Vérifications statiques | `node --check tests/e2e/Test-Interface.cjs`, `docker compose --profile dev config --quiet` et `git diff --check` réussis. |
| Déploiement local | Frontend reconstruit avec `docker compose -p weconnect --profile dev up -d --no-deps --build --wait --wait-timeout 120 frontend`. La pile WEConnect a ensuite été relancée avec `docker compose -p weconnect --profile dev up -d --no-build --wait --wait-timeout 120` après remise en route de Docker Desktop. Huit services sains. La page de connexion et l’illustration répondent en HTTP 200. PostgreSQL confirme 2 comptes, 6 équipements et 308 mesures. |

La [console locale](http://127.0.0.1:18080/connexion) sert la version remaniée. La recette complète est dans [Test-Interface.cjs](../tests/e2e/Test-Interface.cjs).

Illustration [edge-gateway.webp](../apps/frontend/public/visuals/edge-gateway.webp) générée avec ImageGen en mode création, puis encodée en WebP (44 300 octets). Le prompt de création est reproduit ci-dessous.

> Use case: product-mockup. Asset type: background artwork for a refined industrial IoT operations console. Photorealistic studio macro product still life of a compact industrial edge gateway in dark ceramic metal with restrained anodized details, circuit paths and one restrained luminous turquoise status ring on the board. Eye-level three-quarter macro angle, clean materials and gentle depth of field. Horizontal landscape composition. Place the gateway at 70% from the left, near vertical center, with the left third fading smoothly to solid deep petroleum navy (#101e31) for UI overlaid elsewhere. Top and bottom edges also near-black navy. Calm professional teal light, single mint highlight, extremely restrained bloom, no neon sci-fi city and no human. No text, numbers, labels, logos, watermarks, dashboards or lettering.


## 14 décembre 2026 · Recherche et déclencheurs d’automatisation

Dans le formulaire de règle, la recherche interroge le catalogue à la saisie et abandonne la requête précédente. Le déclencheur propose les équipements du client dont le profil définit des mesures. La liste des mesures suit la version de profil de l’équipement choisi. Si une seule mesure est disponible, elle est présélectionnée. Une recherche ultérieure préserve l’équipement déjà choisi. La réouverture d’une règle retrouve ses équipements par identifiant, indépendamment des résultats de la recherche. Les détails du catalogue distinguent visuellement la clé du libellé.

- `npm run build`, construction de l’image Docker et `git diff --check` réussis.
- `node tests/e2e/Test-Rule-Editor.cjs` réussi sur la pile isolée. Recherche, résultat vide, nouvelle tentative après une erreur, isolation des comptes, choix de la mesure, affichage à 390 px, enregistrement, réouverture et simulation vérifiés.
- `node tests/e2e/Test-Interface.cjs`, `node tests/e2e/Test-Operations.cjs` et `.venv/Scripts/python.exe -X utf8 tests/integration/Test-Automation.py` réussis. La recette MQTT, l’ACK HTTP, le Dry Run et la livraison Mailpit passent.
- Frontend redéployé avec `docker compose -p weconnect --profile dev up -d --no-deps --build --wait --wait-timeout 120 frontend`. Le [formulaire d’automatisation](http://127.0.0.1:18080/regles) sert le nouveau module en HTTP 200. La base locale conserve 2 comptes, 6 équipements et 2 règles. La pile isolée a été arrêtée après les tests.


## 14 décembre 2026 · Conditions et sources de Dashboard Studio

Le formulaire de règle distingue le déclencheur des mesures de chaque condition. Les unités sont visibles dans les listes et dans la valeur à comparer. Modifier la mesure de la condition remet sa comparaison et sa valeur à zéro. Passer à un équipement dont le profil contient les mêmes définitions conserve les conditions compatibles.

Dans Dashboard Studio, la recherche actualise les résultats à la saisie et conserve la liaison déjà sélectionnée. La liste des équipements tient compte du type de widget. Le widget de télémétrie sélectionné affiche un aperçu à partir des mesures persistées, avant enregistrement.

- `npm run build`, construction Docker et `git diff --check` réussis.
- `node tests/e2e/Test-Rule-Editor.cjs` a vérifié une condition différente du déclencheur, le passage entre mesures booléennes et numériques, la recherche Studio, une jauge alimentée avec une mesure HTTP reçue et son affichage après sauvegarde puis rechargement.
- Le parcours Chromium du Studio et `.venv/Scripts/python.exe -X utf8 tests/integration/Test-Automation.py` ont vérifié la carte, le graphique, le WebSocket, les commandes, les alertes et Mailpit.
- Le frontend remanié a été redéployé avec `docker compose -p weconnect --profile dev up -d --no-deps --build --wait --wait-timeout 120 frontend`. La console a servi `main-A62655P3.js` en HTTP 200. La base a conservé 6 équipements, 2 règles et 1 tableau.
