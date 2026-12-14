# Démonstration de livraison

## Déroulé de soutenance

Le scénario relie un capteur de serre MQTT, une prise HTTP et un traceur GPS MQTT. Les simulateurs émettent des valeurs synthétiques sur les interfaces d’intégration habituelles. Les profils et la règle sont configurés dans WEConnect.

| Temps indicatif | À l’écran | Preuve à montrer |
|---|---|---|
| 0 à 2 min | Espace administrateur | Deux comptes CLIENT, catalogue des protocoles et un profil public. En recette dédiée, synchroniser pour afficher la sonde de plugin et son schéma. |
| 2 à 4 min | Espace du premier client | Associer les trois équipements à leurs profils. Configurer une jauge et une courbe pour l’humidité, une carte GPS pour le traceur et un interrupteur pour la prise. Sauvegarder, recharger et retrouver la disposition. |
| 4 à 6 min | Automation Studio, puis fiche de la prise | Créer une règle sur `humidite_sol < 30` avec `set_power(true)`, alerte interne et e-mail. Le Dry Run à 18 indique le déclenchement prévu et l’historique reste vide. Activer la règle, démarrer la prise puis la serre. Montrer l’ACK applicatif et l’état de la prise. |
| 6 à 8 min | Notifications, Mailpit et lecture du tableau | Ouvrir l’alerte privée et l’e-mail. Montrer deux positions du traceur. Ouvrir le second compte et vérifier l’absence des ressources du premier. Présenter les résultats de charge et la limite de délai MQTT. |

La [recette d’intégration](sprint-7.md) donne les clés, types et paramètres exacts des profils. Attester l’adresse du premier client depuis l’espace administrateur pour permettre l’action **E-mail**. Saisir les secrets dans les invites masquées des terminaux de simulation. Préparer les terminaux avant de partager l’écran. [Commandes des simulateurs](../../simulators/README.md)

Pour générer les mesures à l’oral, choisir une durée adaptée avec `--samples` et `--interval`. Sur la pile de recette ci-dessous, passer `--http-url http://127.0.0.1:19080` au simulateur maison et `--mqtt-port 19883` à ceux de la serre et du traceur.

## Répétition automatisée sur une base jetable

Depuis la racine du dépôt, avec Docker Desktop démarré et les secrets locaux initialisés par `scripts/Initialize-Dev.ps1`, réserver trois ports libres. Le fichier Compose de recette utilise PostgreSQL, Redis, Mosquitto et Mailpit sur des volumes temporaires. L’image de recette du Gateway charge la sonde indépendante et expose son schéma au catalogue. Les scripts créent leurs propres comptes et équipements dans cette pile.

```powershell
$env:WE_CONNECT_WEB_PORT = '19080'
$env:WE_CONNECT_MQTT_PORT = '19883'
$env:WE_CONNECT_MAILPIT_PORT = '19025'
$env:WE_CONNECT_APP_ORIGIN = "http://127.0.0.1:$($env:WE_CONNECT_WEB_PORT)"
$composeDemo = @('-p', 'weconnect-delivery', '-f', 'compose.yaml', '-f', 'tests/performance/compose.yaml', '-f', 'tests/integration/compose.protocol-probe.yaml', '--profile', 'dev')
docker compose @composeDemo up -d --build --wait --wait-timeout 180
docker compose @composeDemo exec core-api python -m app.modules.auth.bootstrap --email demo-admin@example.org --first-name Demo --last-name WEConnect
$demoAdmin = Get-Credential -UserName 'demo-admin@example.org' -Message 'Compte ADMIN de la pile de recette'
$env:WE_CONNECT_RECIPE_ADMIN = $demoAdmin.UserName
$env:WE_CONNECT_RECIPE_PASSWORD = $demoAdmin.GetNetworkCredential().Password
$env:WE_CONNECT_RECIPE_URL = $env:WE_CONNECT_APP_ORIGIN
$env:WE_CONNECT_RECIPE_MQTT_PORT = $env:WE_CONNECT_MQTT_PORT
$env:WE_CONNECT_RECIPE_MAILPIT_URL = "http://127.0.0.1:$($env:WE_CONNECT_MAILPIT_PORT)"
$env:WE_CONNECT_RECIPE_EXPECT_PROBE = '1'
uv sync --locked
npm --prefix apps/frontend ci
Push-Location apps/frontend
npx playwright install chromium
Pop-Location

foreach ($scenario in @('Test-Telemetry.py','Test-Commands.py','Test-Automation.py','Test-Demonstrations.py')) {
    uv run --locked python (Join-Path 'tests/integration' $scenario)
    if ($LASTEXITCODE) { throw "Échec de $scenario" }
}
node tests/e2e/Test-Operations.cjs
if ($LASTEXITCODE) { throw 'Échec du parcours Chromium.' }
```

Ces scripts vérifient la collecte, l’authentification des équipements, l’isolation interclient, les acquittements, le Dry Run, la livraison d’alertes et d’e-mails, la découverte du plugin et les droits d’administration. Le parcours Chromium contrôle également les sessions simultanées, le rechargement et l’affichage mobile du journal d’audit. [Console de recette](http://127.0.0.1:19080/connexion) · [Mailpit de recette](http://127.0.0.1:19025/)

Pour le test de restauration, garder cette pile et suivre le [guide de sauvegarde](../livraison/sauvegarde-postgresql.md). Ranger ensuite la pile jetable et fermer le terminal de recette.

```powershell
docker compose @composeDemo down
Remove-Item Env:WE_CONNECT_RECIPE_PASSWORD
```
