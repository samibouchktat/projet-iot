# Livraison WEConnect

| Livrable | Contenu |
|---|---|
| [Cahier des charges final](../../CAHIER_DES_CHARGES.md) | Périmètre, critères T01 à T12, résultats et écarts. |
| [Rapport technique](Rapport-technique-WEConnect.pdf) | Décisions d’architecture, réalisation et preuves de recette. [Version modifiable](rapport-technique.md) |
| [UML](../uml/README.md) | Composants, cas d’utilisation, modèle métier et séquences. |
| [Démonstration](../recipes/sprint-9.md) | Déroulé de soutenance et commandes de répétition. |
| [Sauvegarde et restauration PostgreSQL](sauvegarde-postgresql.md) | Export logique et vérification sur une base distincte. |
| [Journal des vérifications](../PROGRESS.md) | Commandes exécutées, résultats et points ouverts. |

Pour lancer la pile locale habituelle depuis la racine du dépôt, ouvrir Docker Desktop puis exécuter `docker compose --profile dev up -d --wait`. La démonstration automatisée utilise son propre projet Compose. [Connexion WEConnect](http://127.0.0.1:18080/connexion) · [Mailpit](http://127.0.0.1:18025/)
