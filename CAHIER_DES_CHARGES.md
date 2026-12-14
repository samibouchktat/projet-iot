# WEConnect — Cahier des charges fonctionnel et technique
Version 3.0 · Référence de livraison du 8 décembre 2026. Le projet couvre le MVP décrit ci-dessous. La section 9 relie les critères aux preuves et aux points encore ouverts. Le sujet académique, le PDF v1.0 et les diagrammes initiaux restent disponibles dans [documentation](documentation). Les identifiants RF historiques sont regroupés par lots dans cette version.

## 1. Objectif et périmètre
Une plateforme unique permet d'intégrer, superviser et piloter des objets hétérogènes sans changer le noyau. Deux protocoles opérationnels MQTT et HTTP, profils configurables, historique, temps réel, commandes, Dashboard Builder No-Code, moteur ECA avec simulation et notifications e-mail/In-App. Trois démos : agriculture, maison, tracking. Les extensions CoAP, SMS, WhatsApp, IA/ML, marketplace, installation à chaud, application mobile native et Kubernetes sont hors MVP. P0 obligatoire ; P1 reportable.

## 2. Acteurs et permissions
| Domaine | ADMIN | CLIENT |
|---|---|---|
| Comptes | créer, modifier, suspendre, rechercher | profil personnel, mot de passe |
| Profils | CRUD/archivage modèles publics | consulter publics, CRUD modèles privés |
| Protocoles | lister, activer/désactiver, état | sélectionner actifs |
| Équipements | inventaire et état technique global | CRUD/archivage propres objets |
| Mesures/commandes | statistiques techniques, pas de mesures privées ni pilotage | propres mesures et commandes |
| Dashboards/règles | compteurs agrégés | CRUD propres ressources, simulation |
| Notifications/audit | suivi technique et audit global expurgé | propres alertes et historiques |
Deux rôles seulement. Les objets et SMTP sont des acteurs techniques. Création des comptes par ADMIN. La suspension révoque les sessions, bloque la collecte authentifiée et les nouvelles livraisons de commandes, met les règles concernées en pause et ferme les abonnements WebSocket. Une commande déjà reçue par un équipement peut avoir été exécutée. Le Core conserve son historique et clôt la commande à son échéance si aucun ACK valide n’a été traité. L’e-mail est envoyé à l’adresse du propriétaire attestée par l’administrateur.

## 3. Exigences par domaine
| Lot | P0 | P1 |
|---|---|---|
| L01 Identité | login, logout, refresh rotatif, profil, mot de passe, RBAC, isolation, gestion comptes | reset par e-mail |
| L02 Profils | modèles publics/privés, types, unités, contraintes, commandes paramétrées, versions, archivage | duplication |
| L03 Objets/protocoles | CRUD objets, profil/protocole, formulaire généré par schéma, credentials uniques, état/last_seen, plugins découverts, activation admin | test connexion UI, rotation UI avancée |
| L04 Télémétrie | MQTT/HTTP, normalisation, validation, historique filtré/paginé, dernières valeurs, WS | CSV, agrégations avancées |
| L05 Commandes | paramètres validés, manuel/automatique, MQTT/HTTP, ACK, statut, expiration, historique | fonctions avancées |
| L06 Dashboard | CRUD, palette, drag/drop, déplacement, resize, bindings, configuration, sauvegarde, modes lecture/édition, widgets jauge/courbe/KPI/interrupteur/bouton/curseur/carte/état | barres, tableau, import/export, duplication, génération initiale |
| L07 Règles | CRUD, activation, source unique, conditions typées AND/OR, actions multiples, cooldown, Dry Run explicable, historique/résultats | duplication, réarmement personnalisable |
| L08 Notifications | e-mail SMTP et In-App, gravité, contenu, compteur non lu, lecture, WS, statut et retries | préférences, filtres avancés |
| L09 Administration/qualité | statistiques, inventaire, état protocoles, audit opérations sensibles, sécurité, tests | tableaux audit avancés, supervision fine |

## 4. Règles métier et modèle
- User : e-mail unique normalisé, rôle ADMIN ou CLIENT, statut ACTIVE/SUSPENDED. Chaque ressource privée a un propriétaire CLIENT. Vérifier les références à chaque mutation et exécution ; les modèles publics sont créés par ADMIN.
- DeviceProfile : version immuable dès usage pour changements incompatibles ; définitions TelemetryDefinition et CommandDefinition uniques par clé et version. Types NUMBER, INTEGER, BOOLEAN, STRING, LOCATION (lat/lon validés). Un modèle peut être capteur seul ou actionneur seul. Device référence exactement un profil et un protocole installé ; paramètres transport séparés des capacités. Un credential actif par objet ; révoquer anciens secrets. États PENDING, ONLINE, OFFLINE, DISABLED ; PENDING signifie jamais vu (ancien UNKNOWN du PDF). Timeout configurable, 60 s proposé.
- TelemetryRecord : une valeur par définition, event_id + telemetry_definition_id unique ; received_at et measured_at UTC. Validation atomique du lot reçu ; message invalide rejeté et tracé, aucune règle. Identité issue du canal authentifié. Les valeurs historiques restent liées à leur version de profil.
- Command : UUID, paramètres, source MANUAL/AUTOMATION, échéance (60 s proposée), PENDING → DISPATCHED → SUCCEEDED/FAILED/EXPIRED ; échec/expiration possible depuis PENDING. ACK applicatif du bon appareil et command_id requis ; PUBACK ne suffit pas. ACK tardif journalisé sans écraser état terminal. Pas de redistribution après expiration. Appareil déduplique command_id ; privilégier set_power plutôt que toggle non idempotent.
- Dashboard possède widgets ; WidgetLayout (x,y,width,height) et WidgetBinding (device, type TELEMETRY/COMMAND/DEVICE_STATUS, définition éventuelle, paramètres). Plusieurs bindings permis, même propriétaire. Valider la compatibilité et dimensions côté serveur. Une jauge/courbe utilise des numériques ; carte LOCATION ; interrupteur commande binaire et état confirmé si disponible. Un widget ne stocke aucun secret ; source archivée devient indisponible.
- Rule possède un RuleTrigger (device + définition), un ConditionGroup AND/OR plat de 1..n conditions et 1..n RuleAction. Opérateurs EQ NE GT GTE LT LTE selon types. Conditions du MVP évaluées sur les champs du message source courant ; champ nécessaire absent/invalide → pas d'action. Actions COMMAND (cible du même client), EMAIL, IN_APP. Cooldown atomique et unicité rule_id+event_id. Déclenchement faux→vrai par défaut (premier vrai éligible), retour à faux réarme ; un franchissement bloqué par cooldown n'est pas rejoué automatiquement, prochain franchissement requis. Aucun arrêt implicite de pompe : règle distincte explicite. Dry Run réutilise évaluateur, retourne chaque condition et résultat, n'écrit ni état ni historique métier et ne produit aucun effet. Historique RuleExecution + ActionExecution, snapshot des configurations, résultats partiels possibles.
- Notification : contenu, destinataire, gravité INFO/WARNING/CRITICAL, read_at. NotificationDelivery par canal, statut PENDING/ACCEPTED/RETRY_PENDING/FAILED, tentatives (3 max proposées), timestamps et erreur. Pour le canal e-mail, ACCEPTED désigne l’acceptation par le serveur SMTP. Dans la recette locale, Mailpit permet aussi de constater la réception. Déduplication logique par action ; résultat SMTP ambigu signalé, pas de promesse exactement-once. Échec SMTP indépendant de télémétrie/commandes. Templates HTML échappés, variables autorisées. Notification visible In-App seulement si canal demandé. Mailpit local ; SMTP réel nécessaire en production.
- Archivage équipement désactive règles qui le référencent et bloque nouvelles commandes ; profil utilisé non supprimable. Désactivation protocole bloque les nouvelles communications et commandes (politique explicite, ne pas perdre historique). Audit : auteur/service, ressource, action, résultat, correlation_id, UTC ; aucun secret.

## 5. Expérience utilisateur
Identité visuelle SaaS WEConnect : bleu nuit, turquoise, surfaces claires/sombres cohérentes, sidebar, typographie et états accessibles. Login, accueil Admin/Client distincts. Admin : comptes, profils publics, protocoles, inventaire, audit. Client : accueil, appareils, profils, historique, Dashboard Studio, Automation Studio, notifications, profil. Dashboard Studio : palette à gauche, grille centrale, panneau de propriétés à droite, sauvegarde et aperçu. Automation Studio : WHEN/IF/THEN, groupes, actions, cooldown, Dry Run et historique. Aucun écran factice présenté comme opérationnel.

## 6. Recette obligatoire
| Test | Résultat attendu |
|---|---|
| T01 | Connexion ADMIN/CLIENT, compte suspendu et refresh révoqué refusés |
| T02 | Client B ne peut lire, modifier, commander ou s'abonner aux ressources A, y compris via références imbriquées |
| T03 | Création profil inédit + objet MQTT/HTTP sans modifier le Core ; mauvais credential refusé |
| T04 | Mesures MQTT et HTTP valides stockées et visibles WS ; invalides rejetées |
| T05 | Commandes MQTT et HTTP confirmées ; sans ACK expiration ; ACK étranger refusé |
| T06 | Dashboard drag/drop et resize sauvegardés ; rechargement restaure positions/bindings ; incompatibilité refusée |
| T07 | Humidité 18 < 30 déclenche commande interprotocole, e-mail et alerte ; répétition bloquée ; retour à faux réarme |
| T08 | Dry Run fournit explication sans commande, notification, écriture métier ni modification cooldown |
| T09 | Mailpit capture e-mail ; indisponibilité SMTP n'arrête pas collecte ; échec et retry tracés |
| T10 | Plugin de test découvert via entry point, schéma exposé sans changement du Core |
| T11 | Rejeu événement et reprise worker : pas de nouvelle action logique ; redémarrage conserve données |
| T12 | GPS carte et historique, maison contrôle confirmé, agriculture automatisation complète |

## 7. Exigences qualité
Objectifs à mesurer sur environnement documenté : 100 objets simulés, jusqu'à 100 messages/s, p95 affichage <1 s, CRUD <300 ms, évaluation règle <200 ms, soumission SMTP <10 s en conditions normales ; couverture 80 % des modules critiques. Ce ne sont pas des résultats garantis. Sécurité : Argon2id, JWT courts, sessions refresh rotatives, TLS HTTPS/WSS/MQTT si exposé, ACL topics, clés HTTP, secrets hors Git, pas d'accès anonyme, limites taille/débit. Portabilité : Docker Compose, volumes, healthchecks, migrations, README, sauvegarde/restauration. Tests Pytest, intégration, Playwright, Locust. API OpenAPI.

## 8. Livrables et arbitrage
Dépôt avec code, tests, CI, migrations, deux plugins fonctionnels, trois simulateurs, interface admin/client, documentation, rapport et démo. Le PDF historique et les UML existants sont préservés. Les décisions récentes de classes (bindings multiples, définitions versionnées, états) prévalent sur les exemples anciens. Les objectifs P0 et sécurité ne sont pas supprimés pour gagner du temps ; remonter tout retard et réduire P1 en premier. Voir [l’architecture](ARCHITECTURE.md), [la roadmap](ROADMAP.md) et [le dossier de livraison](docs/livraison/README.md).

## 9. État de la recette finale

La recette du 8 décembre 2026 utilise deux rôles, des équipements synthétiques et une pile Compose isolée. Elle prolonge les tests Core sur PostgreSQL, les tests Gateway et la mesure de charge du Sprint 8. Les résultats sont consultables dans le [journal de livraison](docs/PROGRESS.md).

| Critère | Résultat constaté | Preuve de recette |
|---|---|---|
| T01 | Rôles séparés, suspension et rejeu de session refusés. | Pytest identité et parcours Chromium de deux sessions dans un même navigateur. |
| T02 | Les accès croisés à l’historique, aux commandes, aux tableaux et aux abonnements sont refusés. | Recettes télémétrie, commandes et démonstration. |
| T03 | Nouveaux profils et équipements HTTP/MQTT inscrits avec leurs identifiants. Authentification incorrecte refusée. | Recette télémétrie et scénario des trois objets. |
| T04 | Télémétrie valide reçue, stockée et affichée. Lots invalides écartés de l’historique. | Recette télémétrie HTTP/MQTT. |
| T05 | ACK applicatifs des deux protocoles vérifiés. Commande non acquittée expirée et ACK étranger refusé. | Recette commandes. |
| T06 | Dépôt, déplacement, redimensionnement, conservation au rechargement et lecture des widgets. Les liaisons incompatibles sont refusées. | Répétition Chromium du Studio et Pytest des tableaux. |
| T07 | L’humidité de 18 % déclenche une commande HTTP confirmée, un e-mail et une alerte privée. Le maintien sous le seuil conserve une exécution. Un retour à faux réarme la règle. | Recettes automatisation et démonstration. |
| T08 | La simulation donne la décision et les actions prévues. L’historique et les notifications restent vides après le Dry Run. | Pytest règles et recette automatisation. |
| T09 | Panne Mailpit tracée, collecte maintenue, e-mail reçu après retour du SMTP. | Arrêt et redémarrage de Mailpit sur la pile de recette. |
| T10 | Sonde découverte par le point d’entrée Python, schéma disponible dans le catalogue et installation dédiée au Gateway. | Recette démonstration avec image de test. |
| T11 | Rejeu acquitté après redémarrage du Worker. Une exécution et trois actions conservées. | Événement déjà traité republié dans le stream de recette. |
| T12 | Deux points GPS consultables, retour d’état de la prise et automatisation de la serre observés. | Recette démonstration et lecture du Studio dans Chromium. |

### Conditions d’acceptation opérationnelle

- **Qualité mesurée** · 100 équipements et 100,2 messages/s en régime établi. Affichage HTTP à 930 ms au p95. CRUD des tableaux à 160 ms au plus au p95, décision de règle à 146,4 ms et acceptation SMTP à 138 ms. Les modules critiques du Core atteignent 93 % de couverture de lignes et le Gateway 89 %. [Mesure et conditions du Sprint 8](docs/PROGRESS.md#charge-mesurée)
- **Écart MQTT** · 11 s au p95 pour la réception WebSocket à pleine charge, délais d’attente inclus. Les 5 836 mesures du test ont été retrouvées en base. La cible d’une seconde reste ouverte pour ce parcours.
- **Portabilité** · Export PostgreSQL, copie de l’archive et restauration sur une base de recette distincte vérifiés. [Guide de sauvegarde](docs/livraison/sauvegarde-postgresql.md)
- **Environnement cible** · SMTP externe, exposition HTTPS/WSS/MQTT sous TLS et reprise complète des volumes d’infrastructure restent à valider avant une ouverture hors de la boucle locale.
