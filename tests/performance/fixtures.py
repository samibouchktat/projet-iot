"""Provision the authenticated devices and rule used by the load test."""

from collections import deque
from dataclasses import dataclass, field
from os import environ
from uuid import UUID, uuid4

from requests import Session


@dataclass(frozen=True)
class Device:
    id: UUID
    protocol: str
    identifier: str
    secret: str = field(repr=False)
    observe: bool = False
    rule_source: bool = False


@dataclass
class TestInventory:
    devices: deque[Device]
    owner_token: str = field(repr=False)
    rule_name: str


def provision(base_url: str, count: int) -> TestInventory:
    marker = uuid4().hex[:10]
    email = f"load-{marker}@example.org"
    password = uuid4().hex + uuid4().hex
    devices: deque[Device] = deque()

    with Session() as session:
        session.headers["Origin"] = base_url

        def call(method, path, expected, body=None):
            response = session.request(
                method, f"{base_url}/api/v1{path}", json=body, timeout=10, allow_redirects=False
            )
            if response.status_code != expected:
                raise RuntimeError(f"{method} {path}: HTTP {response.status_code}")
            return response.json()

        admin = call(
            "POST",
            "/auth/login",
            200,
            {
                "email": environ["WE_CONNECT_RECIPE_ADMIN"],
                "password": environ["WE_CONNECT_RECIPE_PASSWORD"],
            },
        )
        session.headers["Authorization"] = "Bearer " + admin["access_token"]
        call("POST", "/admin/protocols/synchronize", 200, {})
        call(
            "POST",
            "/users",
            201,
            {
                "first_name": "Recette",
                "last_name": "Charge",
                "email": email,
                "password": password,
                "email_verified": True,
            },
        )
        owner = call("POST", "/auth/login", 200, {"email": email, "password": password})
        token = owner["access_token"]
        session.headers["Authorization"] = "Bearer " + token
        profile = call(
            "POST",
            "/device-profiles",
            201,
            {
                "name": "Capteur de charge simulé",
                "visibility": "PRIVATE",
                "telemetry": [
                    {"key": "humidite_sol", "label": "Humidité", "data_type": "NUMBER", "unit": "%"}
                ],
            },
        )
        for index in range(count):
            protocol = "http" if index % 2 == 0 else "mqtt"
            data = call(
                "POST",
                "/devices",
                201,
                {
                    "name": f"Capteur simulé {index + 1:03d}",
                    "protocol_id": protocol,
                    "profile_id": profile["id"],
                },
            )
            credential = data["credential"]
            if not credential["usable"]:
                raise RuntimeError(f"Identifiant {protocol} indisponible")
            devices.append(
                Device(
                    id=UUID(data["device"]["id"]),
                    protocol=protocol,
                    identifier=credential["identifier"],
                    secret=credential["secret"],
                    observe=index % 10 in (0, 1),
                    rule_source=index == 0,
                )
            )

        rule_name = f"Charge {marker}"
        definition_id = profile["telemetry"][0]["id"]
        rule = call(
            "POST",
            "/rules",
            201,
            {
                "name": rule_name,
                "device_id": str(devices[0].id),
                "trigger_definition_id": definition_id,
                "conditions": [{"definition_id": definition_id, "operator": "LT", "value": 30}],
                "cooldown_seconds": 0,
                "actions": [
                    {"kind": "EMAIL", "title": rule_name, "message": "Humidité simulée basse."}
                ],
            },
        )
        call("PATCH", f"/rules/{rule['id']}", 200, {"revision": 1, "enabled": True})

    return TestInventory(devices, token, rule_name)
