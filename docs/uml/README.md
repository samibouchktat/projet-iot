# UML de livraison

Ces sources PlantUML et leurs rendus documentent le build de recette du 8 décembre 2026. Les diagrammes historiques restent disponibles dans [documentation/conceptions](../../documentation/conceptions).

| Vue | Source modifiable | Rendu |
|---|---|---|
| Cas d’utilisation du MVP | [PlantUML](cas-utilisation.puml) | [SVG](rendus/cas-utilisation.svg) |
| Composants de la pile Docker | [PlantUML](composants.puml) | [SVG](rendus/composants.svg) |
| Équipements, mesures et pilotage | [PlantUML](modele-metier.puml) | [SVG](rendus/modele-metier.svg) |
| Règles, exécutions et notifications | [PlantUML](modele-automatisation.puml) | [SVG](rendus/modele-automatisation.svg) |
| Séquence de la mesure MQTT à l’ACK HTTP | [PlantUML](sequence-automation.puml) | [SVG](rendus/sequence-automation.svg) |
| Registre des équipements | [PlantUML](device-registry.puml) | [SVG](rendus/device-registry.svg) |
| Séquence d’enregistrement d’un équipement | [PlantUML](device-registration.puml) | [SVG](rendus/device-registration.svg) |

Les contraintes complètes se trouvent dans les modèles SQLAlchemy et les migrations Alembic. Les états et résultats de recette figurent dans le [cahier des charges](../../CAHIER_DES_CHARGES.md).

Depuis la racine du dépôt, générer les figures avec un JAR PlantUML local et un répertoire de sortie absolu. La recette a utilisé Java 21 et [PlantUML 1.2025.4](https://central.sonatype.com/artifact/net.sourceforge.plantuml/plantuml/1.2025.4).

```powershell
java -jar $plantumlJar -charset UTF-8 -tsvg -o $sortieUml 'docs/uml/*.puml'
```
