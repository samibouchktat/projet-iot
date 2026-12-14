# Sauvegarde et restauration PostgreSQL

Ce guide permet d’exporter les données métier WEConnect puis de vérifier qu’un export se restaure dans une base distincte. Les archives contiennent des données clients et des condensats de secrets. Les conserver dans un répertoire protégé avec des droits restreints. Garder la configuration locale et les secrets d’infrastructure dans leur support dédié.

## Exporter une base existante

Depuis la racine du dépôt, sélectionner le projet Compose source. L’exemple utilise la pile de démonstration définie dans la [recette de livraison](../recipes/sprint-9.md). Pour une autre pile autorisée, utiliser ses options Compose et les valeurs de `POSTGRES_USER` et `POSTGRES_DB` de sa configuration.

```powershell
$backupRoot = Join-Path $env:LOCALAPPDATA 'WEConnect\backups'
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmssfff'
$remoteDump = "/tmp/weconnect-$stamp.dump"
$localDump = Join-Path $backupRoot "weconnect-$stamp.dump"

docker compose @composeDemo exec -T postgres pg_dump -U weconnect -d weconnect -Fc -f $remoteDump
if ($LASTEXITCODE) { throw 'Échec de pg_dump.' }
docker compose @composeDemo cp "postgres:${remoteDump}" $localDump
if ($LASTEXITCODE) { throw 'Échec de la copie du dump.' }
Get-FileHash -Algorithm SHA256 -LiteralPath $localDump
```

`pg_dump` prend un instantané cohérent sur PostgreSQL. Il écrit dans le conteneur et Compose copie le fichier binaire tel quel. Conserver la date, la version PostgreSQL, la révision Alembic et le SHA-256 avec l’archive.

## Vérifier la restauration sur la pile de recette

Utiliser la même version majeure de PostgreSQL que la source. La commande `createdb` exige un nom de base libre. L’application de recette reste connectée à la base d’origine.

```powershell
$restoreDb = "delivery_restore_$stamp".Replace('-', '_')
docker compose @composeDemo exec -T postgres createdb -U weconnect -T template0 $restoreDb
if ($LASTEXITCODE) { throw 'La base de restauration doit être disponible.' }
docker compose @composeDemo cp $localDump postgres:/tmp/weconnect-restore.dump
if ($LASTEXITCODE) { throw 'Échec de la copie vers le conteneur.' }
docker compose @composeDemo exec -T postgres pg_restore --exit-on-error --no-owner -U weconnect -d $restoreDb /tmp/weconnect-restore.dump
if ($LASTEXITCODE) { throw 'Échec de la restauration.' }
$inventory = "select (select version_num from alembic_version), (select count(*) from users), (select count(*) from devices), (select count(*) from telemetry_records), (select count(*) from commands), (select count(*) from dashboards), (select count(*) from rules), (select count(*) from notifications);"
docker compose @composeDemo exec -T postgres psql -U weconnect -d weconnect -Atc $inventory
docker compose @composeDemo exec -T postgres psql -U weconnect -d $restoreDb -Atc $inventory
```

Comparer la révision de migration et les inventaires métier. Pour une comparaison exacte, finir les envois et attendre que les actions de la démonstration soient stabilisées avant l’export. Conserver le résultat sans joindre les données personnelles au rapport.

Redis (files, événements en attente et tickets), Mosquitto et Mailpit ont des données d’exécution distinctes de PostgreSQL. Un plan de reprise complet couvre également ces volumes et la configuration protégée. Avant toute remise en service sur une base restaurée, établir les commandes encore en circulation, les livraisons SMTP et la politique de réouverture des sessions. La restauration testée ici valide l’archive PostgreSQL sur une base de recette indépendante.
