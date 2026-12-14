# WEConnect

Rapport technique de livraison · Projet de fin d’année · 8 décembre 2026

WEConnect supervise et pilote des objets connectés décrits par des profils réutilisables. Le prototype relie un capteur de serre MQTT, une prise HTTP et un traceur GPS MQTT. Un client compose ses tableaux de bord et configure les règles depuis la console. Un administrateur maintient les comptes et le catalogue public et suit l’état technique de la plateforme.

## Périmètre de la livraison

| Fonction | Résultat livré |
|---|---|
| Intégration d’un objet | Profil versionné, protocole choisi au moment de l’inscription et identifiants propres à l’objet. |
| Supervision | Mesures validées, historique paginé, vue en temps réel, tableaux de bord et carte GPS. |
| Pilotage | Commandes HTTP et MQTT, statut de transmission et résultat applicatif confirmé par l’équipement. |
| Automatisation | Règles événement-condition-action, simulation, réarmement, temporisation et historique par action. |
| Exploitation | Alertes privées, e-mails, journal d’audit filtrable, supervision administrateur et sauvegarde PostgreSQL. |

## Question de conception

Les équipements ne publient ni les mêmes mesures ni les mêmes commandes. Le profil versionné sépare ces capacités de la configuration réseau. Cette séparation permet d’ajouter un nouvel objet MQTT ou HTTP depuis la console. Le Gateway étend la communication par un contrat de plugin, tandis que le Core continue de traiter les mêmes événements métier.

Le prototype a été validé sur Docker Desktop, avec des équipements simulés et Mailpit. Sous charge, la collecte persistée atteint environ 100 messages par seconde en régime établi. Le délai de livraison des événements WebSocket MQTT à cette charge reste le principal écart mesuré.

<!-- page -->

# Architecture et sécurité

Le Core FastAPI regroupe l’identité, les profils, les équipements, la télémétrie, les commandes, les tableaux, les règles et l’audit. Le Core API et le Worker partagent leur image et le modèle PostgreSQL. Le premier sert le REST et les WebSockets. Le second traite les événements et les livraisons de notification. Une transaction peut ainsi stocker une mesure et son événement à publier dans l’outbox.

![Composants de la pile Docker Compose](../uml/rendus/composants.svg)

## Frontières techniques

Le Gateway exécute les adaptateurs HTTP et MQTT, découverts par les points d’entrée Python `weconnect.protocols`. Il interroge des routes internes du Core pour vérifier les équipements, lire leur configuration et contrôler la distribution des commandes. Les échanges de télémétrie et de résultats transitent par les streams Redis. La sonde de recette a été installée dans une image Gateway dédiée et découverte avec son schéma de configuration.

## Protection des accès

Le Core applique deux rôles et vérifie la propriété des ressources. Les mots de passe utilisent Argon2id. Le JWT d’accès dure 15 minutes. Le jeton de renouvellement opaque est rotatif, révocable et transporté dans un cookie HttpOnly avec une durée absolue de sept jours. Chaque onglet de la console sélectionne sa session par un identifiant dédié. Un ticket WebSocket à usage unique lie l’abonnement à sa ressource. Les informations d’audit accessibles aux administrateurs se limitent aux métadonnées de suivi.

<!-- page -->

# Réalisation et démonstration

## De la mesure à la commande

1. Le capteur MQTT publie une humidité de 18 %. Mosquitto vérifie les droits sur le sujet. Le Gateway normalise l’événement. Le Worker valide le lot contre le profil, enregistre la mesure et publie l’événement métier.
2. La règle active compare l’humidité au seuil de 30 %. Le passage à vrai déclenche trois actions. Le Dry Run applique le même évaluateur et expose le résultat des conditions, sans créer d’exécution.
3. La prise interroge le Gateway par HTTP, applique `set_power(true)` une fois par UUID et renvoie un ACK applicatif. Le Core enregistre le succès. Une mesure ultérieure de la prise confirme que son état est allumé.
4. Le centre de notifications affiche l’alerte au propriétaire. Le Worker adresse l’e-mail au compte attesté et enregistre la réponse du serveur SMTP. Mailpit permet d’observer le message en recette.
5. Le traceur transmet deux positions MQTT. Le tableau affiche la carte et l’historique des points. La disposition des widgets et leurs liaisons sont persistées dans PostgreSQL.

## Garanties observées

| Vérification | Comportement observé |
|---|---|
| Identité du propriétaire | Le second client ne peut lire les mesures ni le tableau du premier. L’administrateur accède aux compteurs techniques. |
| Fiabilité des commandes | Le bon équipement doit acquitter la commande avant son échéance. Le résultat tardif est journalisé. L’UUID permet au simulateur de dédupliquer les effets. |
| Rejeu d’événement | Une même télémétrie validée rejouée après redémarrage du Worker conserve une seule exécution métier et trois actions. |
| Échec SMTP local | L’erreur planifie une nouvelle tentative. La collecte reste disponible pendant la panne. Le message est capturé par Mailpit après son retour. |

Les simulateurs suivent les clés de profil et les protocoles configurés. Les fichiers `simulators/README.md` et `docs/recipes/sprint-9.md` indiquent les commandes et l’ordre de passage.

<!-- page -->

# Validation et écarts

Les tests couvrent le Core sur PostgreSQL 17.10, le Gateway et les parcours réels sur une pile Docker isolée. La répétition utilise une base jetable, un administrateur dédié, des équipements synthétiques et une boîte Mailpit distincte.

| Contrôle | Résultat |
|---|---|
| Tests Python | 74 réussites dans le Core et 28 dans le Gateway. Couverture de 93 % des lignes des modules critiques du Core et de 89 % du Gateway au Sprint 8. |
| Recette d’intégration | Collecte HTTP et MQTT, commandes et ACK, refus d’accès interclient, règles, notifications, GPS, audit et découverte du plugin. |
| Console Chromium | Dépôt, déplacement et redimensionnement de widgets, sauvegarde, rechargement, carte et commande confirmée. Sessions ADMIN et CLIENT séparées et affichage à 375 px. |
| Base PostgreSQL | Révision `0007_automation`. Export logique et restauration dans une base indépendante, puis comparaison des inventaires. |

## Mesures de charge

Locust a simulé 50 objets HTTP, 50 objets MQTT et 20 abonnements WebSocket. La pile Docker Desktop disposait de 20 processeurs logiques et de 15,45 Gio. Les délais suivants sont des p95 obtenus sur cette recette et les mesures HTTP au navigateur proviennent de 20 observations Chromium.

| Mesure | Résultat du Sprint 8 |
|---|---|
| Débit et stockage | 88,3 messages/s sur 65 s, montée comprise. 100,2 messages/s en régime établi et 5 836 mesures retrouvées en base. |
| Affichage HTTP | 930 ms entre envoi et apparition de la mesure en console. |
| Tableaux et automatisation | Opérations CRUD à 160 ms au plus. Décision de règle à 146,4 ms. Acceptation SMTP à 138 ms avec Mailpit. |
| Temps réel MQTT | 350 ms jusqu’au PUBACK. 11 s jusqu’à l’événement WebSocket en incluant les délais d’attente. Ce parcours reste au-dessus de la cible d’une seconde. |

La latence MQTT doit être réévaluée avant tout engagement à pleine charge. L’environnement cible doit aussi valider le SMTP externe et la terminaison TLS. Les preuves, commandes et conditions détaillées figurent dans `docs/PROGRESS.md`.

<!-- page -->

# Exploitation et sources

## Lancer la console

Depuis le dépôt et avec Docker Desktop en mode conteneurs Linux, exécuter `docker compose --profile dev up -d --wait`. La console locale écoute sur le port 18080, Mosquitto sur 11883 et Mailpit sur 18025. PostgreSQL et Redis communiquent sur les réseaux internes de Compose.

Le Core applique les migrations au démarrage. L’administrateur est créé avec le programme d’amorçage interactif. Les secrets d’installation restent dans le fichier local `.env`. Les sauvegardes PostgreSQL et les secrets d’infrastructure sont conservés séparément. Les volumes Redis, Mosquitto et Mailpit font partie d’un plan de reprise complet.

## Dossier de référence

| Source | Contenu |
|---|---|
| Sujet académique et cahier des charges v1.0 | Documents d’origine dans `documentation/`. |
| `CAHIER_DES_CHARGES.md` | Périmètre final, critères T01 à T12 et écarts mesurés. |
| `ARCHITECTURE.md` et `docs/uml/` | Frontières, composants, modèle métier et séquences. |
| `docs/recipes/sprint-9.md` | Découpage de la démonstration et répétition sur pile jetable. |
| `sauvegarde-postgresql.md` | Export et restauration d’un instantané PostgreSQL. |
| `docs/PROGRESS.md` | Historique des vérifications et résultats locaux. |

## Conclusion

Le prototype démontre qu’un objet doté d’un profil inédit peut être enregistré, supervisé et piloté en utilisant les capacités déclarées dans son profil. La chaîne de démonstration relie deux transports réels et trois scénarios sans évolution du code métier. Le dossier de livraison documente les contrôles reproductibles et les limites à traiter avant un déploiement externe.
