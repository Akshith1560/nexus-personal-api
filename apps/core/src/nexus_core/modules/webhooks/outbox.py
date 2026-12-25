"""Transactional webhook outbox with SSRF-guarded delivery and HMAC signing."""

import asyncio
import json
import socket
import time
from datetime import timedelta
from ipaddress import ip_address
from typing import Any
from urllib.parse import urlsplit

from aiohttp import ClientError, ClientSession, DummyCookieJar, TCPConnector
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection

from ...config import Settings
from ...storage.models import now, webhook_deliveries, webhooks
from ...storage.sql import SQLStore
from ..hub.enrich import public_socket
from .crypto import decrypt_secret, master_key_bytes, sign_payload


class SSRFBlockedError(ValueError):
    """Raised when a webhook destination violates outbound SSRF policy."""


def _loopback_only_socket(info: tuple[Any, ...]) -> socket.socket:
    family, kind, proto, _, address = info
    ip = ip_address(address[0])
    if not ip.is_loopback:
        raise SSRFBlockedError("Test loopback mode only permits loopback targets")
    return socket.socket(family, kind, proto)


def _ssrf_public_socket(info: tuple[Any, ...]) -> socket.socket:
    try:
        return public_socket(info)
    except ValueError as exc:
        raise SSRFBlockedError(str(exc)) from exc


def validate_target_url(raw_url: str, *, allow_loopback: bool = False) -> str:
    parsed = urlsplit(raw_url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise HTTPException(422, "Webhook target_url must be a valid http(s) URL.")
    if parsed.username or parsed.password:
        raise HTTPException(422, "Webhook target_url cannot contain credentials.")
    host = parsed.hostname.lower().rstrip(".")
    port = parsed.port or (443 if parsed.scheme == "https" else 80)

    if allow_loopback and host in {"127.0.0.1", "localhost", "::1"}:
        return raw_url.strip()

    if port not in (80, 443):
        raise HTTPException(
            422, "Webhook target_url must use standard HTTP(S) ports (80 or 443)."
        )
    if host in {"localhost", "metadata.google.internal"} or host.endswith(
        (".local", ".internal", ".localhost")
    ):
        raise HTTPException(422, "Webhook target_url must target a public host.")
    try:
        ip = ip_address(host)
    except ValueError:
        ip = None
    if ip is not None and (
        not ip.is_global
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_loopback
        or ip.is_link_local
        or getattr(ip, "ipv4_mapped", None)
        or getattr(ip, "sixtofour", None)
    ):
        raise HTTPException(422, "Webhook target_url cannot target a non-public IP.")
    return raw_url.strip()


async def enqueue_event(
    conn: AsyncConnection, event_type: str, payload: dict[str, Any]
) -> list[str]:
    """Insert pending webhook outbox rows atomically inside the caller transaction."""
    rows = (
        await conn.execute(
            select(webhooks.c.id, webhooks.c.events).where(
                webhooks.c.is_active.is_(True),
                webhooks.c.deleted_at.is_(None),
            )
        )
    ).mappings()
    delivery_ids: list[str] = []
    stamp = now()
    for hook in rows:
        subscribed = hook["events"] or []
        if event_type in subscribed or "*" in subscribed:
            delivery_id = (
                await conn.execute(
                    webhook_deliveries.insert()
                    .values(
                        webhook_id=hook["id"],
                        event_type=event_type,
                        payload=payload,
                        attempts=0,
                        next_retry_at=stamp,
                    )
                    .returning(webhook_deliveries.c.id)
                )
            ).scalar_one()
            delivery_ids.append(str(delivery_id))
    return delivery_ids


async def _deliver_one(
    target_url: str,
    secret: str,
    delivery_id: str,
    event_type: str,
    payload: dict[str, Any],
    settings: Settings,
) -> tuple[int | None, str | None, bool]:
    """Return (status_code, error_message, ssrf_blocked)."""
    try:
        validate_target_url(
            target_url, allow_loopback=settings.webhook_allow_loopback_for_tests
        )
    except HTTPException as exc:
        return None, str(exc.detail), True

    timestamp = int(time.time())
    body = json.dumps(
        {
            "id": delivery_id,
            "event": event_type,
            "timestamp": timestamp,
            "data": payload,
        },
        separators=(",", ":"),
        sort_keys=True,
    ).encode("utf-8")
    signature = sign_payload(secret, timestamp, body)
    socket_factory = (
        _loopback_only_socket
        if settings.webhook_allow_loopback_for_tests
        else _ssrf_public_socket
    )
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "Nexus-Webhook-Dispatcher/1.0",
        "X-Nexus-Event": event_type,
        "X-Nexus-Delivery": delivery_id,
        "X-Nexus-Timestamp": str(timestamp),
        "X-Nexus-Signature-256": signature,
    }
    try:
        async with (
            asyncio.timeout(settings.webhook_timeout_seconds),
            ClientSession(
                connector=TCPConnector(socket_factory=socket_factory),
                cookie_jar=DummyCookieJar(),
                trust_env=False,
            ) as client,
            client.post(
                target_url, data=body, headers=headers, allow_redirects=False
            ) as res,
        ):
            if 200 <= res.status < 300:
                return res.status, None, False
            return res.status, f"Upstream returned HTTP {res.status}", False
    except SSRFBlockedError as exc:
        return None, str(exc), True
    except (ClientError, OSError, TimeoutError, ValueError) as exc:
        return None, f"Delivery error: {type(exc).__name__}", False


async def dispatch_pending(
    store: SQLStore, settings: Settings, *, limit: int = 20
) -> dict[str, int]:
    """Process due webhook outbox deliveries with atomic claiming, HMAC signing, and SSRF guard."""
    stamp = now()
    claim_lease_seconds = max(30, settings.webhook_timeout_seconds * 4)
    lease_until = stamp + timedelta(seconds=claim_lease_seconds)

    async with store.transaction() as conn:
        candidates = (
            (
                await conn.execute(
                    select(
                        webhook_deliveries.c.id,
                        webhook_deliveries.c.webhook_id,
                        webhook_deliveries.c.event_type,
                        webhook_deliveries.c.payload,
                        webhook_deliveries.c.attempts,
                        webhooks.c.target_url,
                        webhooks.c.secret_ciphertext,
                    )
                    .join(webhooks, webhooks.c.id == webhook_deliveries.c.webhook_id)
                    .where(
                        webhook_deliveries.c.deleted_at.is_(None),
                        webhook_deliveries.c.delivered_at.is_(None),
                        webhook_deliveries.c.attempts < settings.webhook_max_attempts,
                        (
                            webhook_deliveries.c.next_retry_at.is_(None)
                            | (webhook_deliveries.c.next_retry_at <= stamp)
                        ),
                        webhooks.c.deleted_at.is_(None),
                        webhooks.c.is_active.is_(True),
                    )
                    .order_by(webhook_deliveries.c.created_at)
                    .limit(limit)
                )
            )
            .mappings()
            .all()
        )
        pending: list[dict[str, Any]] = []
        for candidate in candidates:
            claim = await conn.execute(
                webhook_deliveries.update()
                .where(
                    webhook_deliveries.c.id == candidate["id"],
                    webhook_deliveries.c.deleted_at.is_(None),
                    webhook_deliveries.c.delivered_at.is_(None),
                    webhook_deliveries.c.attempts == candidate["attempts"],
                    (
                        webhook_deliveries.c.next_retry_at.is_(None)
                        | (webhook_deliveries.c.next_retry_at <= stamp)
                    ),
                )
                .values(
                    attempts=int(candidate["attempts"]) + 1,
                    next_retry_at=lease_until,
                    updated_at=stamp,
                )
            )
            if claim.rowcount == 1:
                pending.append(dict(candidate))

    stats = {"attempted": 0, "delivered": 0, "failed": 0, "blocked": 0}
    key_bytes = master_key_bytes(settings)

    for row in pending:
        stats["attempted"] += 1
        delivery_id = str(row["id"])
        attempts = int(row["attempts"]) + 1
        ciphertext = row["secret_ciphertext"]
        status_code: int | None
        err: str | None
        blocked: bool
        if not ciphertext:
            status_code, err, blocked = (
                None,
                "Webhook missing encrypted signing secret",
                True,
            )
        else:
            try:
                secret = decrypt_secret(str(ciphertext), key_bytes)
            except ValueError:
                status_code, err, blocked = (
                    None,
                    "Webhook signing secret decryption failed",
                    True,
                )
            else:
                status_code, err, blocked = await _deliver_one(
                    str(row["target_url"]),
                    secret,
                    delivery_id,
                    str(row["event_type"]),
                    dict(row["payload"]),
                    settings,
                )

        finished_at = now()
        if err is None and status_code is not None and 200 <= status_code < 300:
            stats["delivered"] += 1
            values: dict[str, Any] = {
                "status_code": status_code,
                "attempts": attempts,
                "delivered_at": finished_at,
                "next_retry_at": None,
                "last_error": None,
                "updated_at": finished_at,
            }
        elif blocked:
            stats["blocked"] += 1
            values = {
                "status_code": status_code,
                "attempts": settings.webhook_max_attempts,
                "next_retry_at": None,
                "last_error": err,
                "updated_at": finished_at,
            }
        else:
            stats["failed"] += 1
            backoff_seconds = min(3600, 15 * (2 ** (attempts - 1)))
            next_retry = (
                finished_at + timedelta(seconds=backoff_seconds)
                if attempts < settings.webhook_max_attempts
                else None
            )
            values = {
                "status_code": status_code,
                "attempts": attempts,
                "next_retry_at": next_retry,
                "last_error": err,
                "updated_at": finished_at,
            }

        async with store.transaction() as conn:
            await conn.execute(
                webhook_deliveries.update()
                .where(webhook_deliveries.c.id == delivery_id)
                .values(**values)
            )

    return stats
