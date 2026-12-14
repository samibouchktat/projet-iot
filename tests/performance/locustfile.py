"""Exercise authenticated telemetry, live observations and dashboard CRUD on a test stack."""

import json
import sys
from contextlib import ExitStack
from pathlib import Path
from time import perf_counter
from urllib.parse import urlsplit
from uuid import uuid4, uuid5

import gevent
from fixtures import provision
from locust import HttpUser, constant, events, task
from locust.exception import StopUser
from websockets.exceptions import WebSocketException
from websockets.sync.client import connect

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "simulators"))
from send_telemetry import MqttSender, message  # noqa: E402


@events.init_command_line_parser.add_listener
def configure(parser):
    parser.add_argument("--mqtt-port", type=int, required=True)
    parser.add_argument("--period", type=float, default=1.0, help="Seconds between device sends")


@events.test_start.add_listener
def prepare(environment, **_):
    options = environment.parsed_options
    if options.num_users is None or options.num_users < 2 or options.period <= 0:
        raise SystemExit(
            "Use at least two users (one device and one CRUD user) and a positive period."
        )
    inventory = provision(environment.host.rstrip("/"), options.num_users - 1)
    environment.inventory = inventory
    print(
        f"Équipements simulés : {len(inventory.devices)}. Règle de mesure : {inventory.rule_name}",
        flush=True,
    )


class DeviceUser(HttpUser):
    def record(self, kind, name, started, error=None, length=0):
        self.environment.events.request.fire(
            request_type=kind,
            name=name,
            response_time=(perf_counter() - started) * 1000,
            response_length=length,
            exception=error,
            context={},
        )

    def on_start(self):
        self.resources = ExitStack()
        self.pending = {}
        self.sent = 0
        self.device = self.environment.inventory.devices.popleft()
        host = urlsplit(self.host)
        self.headers = {
            "Origin": self.host,
            "Authorization": "Bearer " + self.environment.inventory.owner_token,
        }
        self.sender = None
        started = perf_counter()
        try:
            if self.device.protocol == "mqtt":
                self.sender = self.resources.enter_context(
                    MqttSender(
                        host.hostname,
                        self.environment.parsed_options.mqtt_port,
                        self.device.identifier,
                        self.device.secret,
                    )
                )
                reason = self.sender.connection_code
                if reason is None or reason.is_failure:
                    raise RuntimeError("CONNACK refusé")
            if self.device.observe:
                self.subscribe(host.scheme)
        except (WebSocketException, OSError, RuntimeError, TimeoutError):
            self.resources.close()
            self.record("SETUP", self.device.protocol, started, RuntimeError("Connexion échouée"))
            raise StopUser from None
        self.next_send = perf_counter() + (self.device.id.int % 1000) / 1000

    def subscribe(self, scheme):
        with self.client.post(
            "/api/v1/ws-ticket",
            headers=self.headers,
            json={"device_id": str(self.device.id)},
            catch_response=True,
            timeout=8,
        ) as response:
            if response.status_code != 201:
                response.failure(f"HTTP {response.status_code}")
                raise RuntimeError("Ticket refusé")
            ticket = response.json()["ticket"]
        ws_base = self.host.replace(scheme, "wss" if scheme == "https" else "ws", 1)
        socket = self.resources.enter_context(
            connect(ws_base + "/ws", origin=self.host, open_timeout=8, close_timeout=0.5)
        )
        socket.send(ticket)
        if json.loads(socket.recv(timeout=8))["type"] != "subscribed":
            raise RuntimeError("Abonnement refusé")
        reader = gevent.spawn(self.observe, socket)
        self.resources.callback(reader.kill)

    def observe(self, socket):
        try:
            for raw in socket:
                event = json.loads(raw)
                if event["type"] == "telemetry.updated":
                    started = self.pending.pop(event["telemetry"]["correlation_id"], None)
                    if started is not None:
                        self.record("WS", self.device.protocol + " telemetry.updated", started)
        except (OSError, WebSocketException):
            self.record(
                "WS", "connexion interrompue", perf_counter(), RuntimeError("WebSocket fermé")
            )

    def wait_time(self):
        return max(self.next_send - perf_counter(), 0)

    @task
    def publish(self):
        gevent.sleep(self.wait_time())
        period = self.environment.parsed_options.period
        self.next_send = max(self.next_send + period, perf_counter())
        started = perf_counter()
        self.sent += 1
        value = 18 if self.device.rule_source and self.sent % 12 == 1 else 44
        message_id = uuid4()
        payload = message({"humidite_sol": value}, message_id)
        event_id = str(uuid5(self.device.id, str(message_id)))
        if self.device.observe:
            self.pending[event_id] = started
            expired = [key for key, sent_at in self.pending.items() if started - sent_at > 10]
            for key in expired:
                self.record(
                    "WS",
                    self.device.protocol + " telemetry.updated",
                    self.pending.pop(key),
                    TimeoutError("Événement non reçu avant 10 s"),
                )

        if self.sender:
            error = None
            try:
                reason = self.sender.publish(self.device.id, payload)
                if reason.is_failure or reason.value == 16:
                    error = RuntimeError("Publication MQTT refusée ou sans abonné")
            except (OSError, RuntimeError, TimeoutError) as exc:
                error = exc
            self.record("MQTT", "telemetry PUBACK", started, error, len(payload))
            return

        with self.client.post(
            "/iot/v1/telemetry",
            data=payload,
            headers={
                "Authorization": f"Bearer {self.device.secret}",
                "X-Device-Id": self.device.identifier,
                "Content-Type": "application/json",
            },
            catch_response=True,
            allow_redirects=False,
            timeout=8,
        ) as response:
            if response.status_code != 202:
                response.failure(f"HTTP {response.status_code}")

    def on_stop(self):
        if self.device.observe and self.pending:
            gevent.sleep(1)
            for started in self.pending.values():
                self.record(
                    "WS",
                    self.device.protocol + " telemetry.updated",
                    started,
                    TimeoutError("Événement encore en attente à la fin"),
                )
        self.resources.close()


class DashboardUser(HttpUser):
    fixed_count = 1
    wait_time = constant(1)

    @task
    def dashboard_crud(self):
        headers = {
            "Origin": self.host,
            "Authorization": "Bearer " + self.environment.inventory.owner_token,
        }
        root = "/api/v1/dashboards"
        with self.client.post(
            root,
            json={"name": "Tableau de charge simulée", "widgets": []},
            headers=headers,
            timeout=8,
            catch_response=True,
        ) as response:
            if response.status_code != 201:
                response.failure(f"HTTP {response.status_code}")
                return
            board = response.json()
        path = f"{root}/{board['id']}"
        self.client.get(path, name=root + "/:id", headers=headers, timeout=8)
        self.client.put(
            path,
            name=root + "/:id",
            headers=headers,
            json={"name": "Tableau modifié", "widgets": [], "revision": board["revision"]},
            timeout=8,
        )
        self.client.delete(path, name=root + "/:id", headers=headers, timeout=8)
