-- Run after the dedicated load test using psql -v rule_name='Charge ...'.
-- Output contains aggregate timings only.
\set ON_ERROR_STOP on

SELECT d.protocol_id AS protocole,
       count(DISTINCT d.id) AS equipements,
       count(DISTINCT t.device_id) AS equipements_actifs,
       count(t.id) AS mesures_stockees
FROM devices AS d
LEFT JOIN telemetry_records AS t ON t.device_id = d.id
WHERE d.owner_id IN (SELECT owner_id FROM rules WHERE name = :'rule_name')
GROUP BY d.protocol_id
ORDER BY d.protocol_id;

WITH durations AS (
    SELECT extract(epoch FROM (x.executed_at - t.received_at)) * 1000 AS ms
    FROM rule_executions AS x
    JOIN rules AS r ON r.id = x.rule_id
    JOIN telemetry_records AS t ON t.event_id = x.event_id AND t.key = 'humidite_sol'
    WHERE r.name = :'rule_name' AND x.outcome = 'TRIGGERED'
)
SELECT count(*) AS declenchements,
       round((percentile_cont(0.95) WITHIN GROUP (ORDER BY ms))::numeric, 1) AS p95_regle_ms
FROM durations;

SELECT d.status,
       count(*) AS livraisons,
       round((percentile_cont(0.95) WITHIN GROUP (
           ORDER BY extract(epoch FROM (d.updated_at - n.created_at))
       ) FILTER (WHERE d.status = 'ACCEPTED'))::numeric, 3) AS p95_acceptation_smtp_s
FROM notification_deliveries AS d
JOIN notifications AS n ON n.id = d.notification_id
WHERE n.rule_name = :'rule_name' AND d.channel = 'EMAIL'
GROUP BY d.status
ORDER BY d.status;
