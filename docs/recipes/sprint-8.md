# Recette du Sprint 8 — Qualité

La recette crée des comptes, équipements, mesures et notifications synthétiques. Utiliser une pile Compose dédiée avec une base et une boîte Mailpit jetables.

## Démarrage

Depuis la racine du dépôt, choisir trois ports libres. Le projet Compose ci-dessous utilise des réseaux séparés et des volumes temporaires en mémoire.

```powershell
$env:WE_CONNECT_WEB_PORT = '19080'
$env:WE_CONNECT_MQTT_PORT = '19883'
$env:WE_CONNECT_MAILPIT_PORT = '19025'
$env:WE_CONNECT_APP_ORIGIN = "http://127.0.0.1:$($env:WE_CONNECT_WEB_PORT)"
$composeQualite = @('-p', 'weconnect-quality', '-f', 'compose.yaml', '-f', 'tests/performance/compose.yaml', '--profile', 'dev')
docker compose @composeQualite up -d --build --wait --wait-timeout 180
docker compose @composeQualite exec core-api python -m app.modules.auth.bootstrap --email charge-admin@example.org --first-name Charge --last-name Recette
$adminCharge = Get-Credential -UserName 'charge-admin@example.org' -Message 'Administrateur de la pile de recette'
$env:WE_CONNECT_RECIPE_ADMIN = $adminCharge.UserName
$env:WE_CONNECT_RECIPE_PASSWORD = $adminCharge.GetNetworkCredential().Password
uv sync --locked --group performance
New-Item -ItemType Directory -Path test-results -Force | Out-Null
```

## Charge

Un utilisateur Locust correspond à un équipement, avec un utilisateur supplémentaire qui crée, lit, modifie et supprime des tableaux de bord. Les équipements envoient chacun une mesure par période, moitié en HTTP, moitié en MQTT. Seuls les PUBACK MQTT positifs avec abonné et les réponses HTTP 202 comptent comme acceptation du transport.

```powershell
uv run --locked --group performance locust -f tests/performance/locustfile.py --headless -u 11 -r 5 -t 30s --stop-timeout 10 --host $env:WE_CONNECT_APP_ORIGIN --mqtt-port $env:WE_CONNECT_MQTT_PORT --csv test-results/charge-10
uv run --locked --group performance locust -f tests/performance/locustfile.py --headless -u 101 -r 20 -t 90s --stop-timeout 10 --host $env:WE_CONNECT_APP_ORIGIN --mqtt-port $env:WE_CONNECT_MQTT_PORT --csv test-results/charge-100 --csv-full-history
```

Le paramètre `--period` (secondes) vaut 1 par défaut. Les CSV séparent les échantillons **HTTP**, **MQTT** et **WS**. Pour calculer le débit de télémétrie, compter seulement les lignes HTTP `/iot/v1/telemetry` et MQTT `telemetry PUBACK`. Les observations WS utilisent la corrélation du message sur un sous-ensemble d’équipements. Elles mesurent de l’envoi à la réception de l’événement par le client. Le rendu graphique dans le navigateur demande une mesure séparée.

Le capteur HTTP de référence déclenche périodiquement une règle qui soumet un e-mail. Après écoulement de la file, utiliser le nom de règle affiché par Locust pour comparer le nombre de mesures stockées aux acceptations du transport et calculer les délais observés.

```powershell
$regleCharge = Read-Host 'Nom de la règle de mesure affiché par Locust'
docker compose @composeQualite cp tests/performance/results.sql postgres:/tmp/weconnect-load-results.sql
docker compose @composeQualite exec -T postgres psql -U weconnect -d weconnect -v "rule_name=$regleCharge" -f /tmp/weconnect-load-results.sql
```

Le p95 des règles couvre l’intervalle de réception à la décision enregistrée. Le p95 SMTP couvre la création de la notification jusqu’à l’enregistrement de l’acceptation SMTP. Mailpit permet de vérifier le nombre d’e-mails reçus. [Mailpit de recette](http://127.0.0.1:19025/)

## Affichage Chromium

Avec les dépendances frontend et Chromium installés, lancer le script pendant la charge pour mesurer l’intervalle entre l’envoi HTTP d’une mesure et son apparition dans la fiche Angular. Il vérifie vingt valeurs successives, sans recharger la page.

```powershell
npm --prefix apps/frontend ci
Push-Location apps/frontend
npx playwright install chromium
Pop-Location
$env:WE_CONNECT_RECIPE_URL = $env:WE_CONNECT_APP_ORIGIN
node tests/performance/Measure-Display.cjs
```

## Couverture

Lancer Pytest sur une base PostgreSQL jetable à l’aide de `WE_CONNECT_TEST_DATABASE_URL`. Les modules critiques sont détaillés dans le relevé du sprint.

```powershell
uv run --locked --directory apps/core-api coverage run --concurrency=thread,greenlet --source=app -m pytest -q
uv run --locked --directory apps/core-api coverage report -m '--include=app/modules/auth/*,app/modules/devices/*,app/modules/telemetry/*,app/modules/commands/*,app/modules/rules/*,app/modules/notifications/*'
uv run --locked --directory apps/protocol-gateway coverage run --concurrency=thread,greenlet --source=app -m pytest -q
uv run --locked --directory apps/protocol-gateway coverage report -m
docker compose @composeQualite down
Remove-Item Env:WE_CONNECT_RECIPE_PASSWORD
```
