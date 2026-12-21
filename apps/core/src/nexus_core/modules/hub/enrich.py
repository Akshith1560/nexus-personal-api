"""Optional, bounded metadata reads. Validate the actual destination before connecting."""

import asyncio
import socket
from html.parser import HTMLParser
from ipaddress import ip_address
from typing import Any

from aiohttp import ClientError, ClientSession, DummyCookieJar, TCPConnector
from fastapi import HTTPException
from pydantic import HttpUrl


def public_socket(info: tuple[Any, ...]) -> socket.socket:
    family, kind, proto, _, address = info
    ip = ip_address(address[0])
    if (
        not ip.is_global
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_loopback
        or ip.is_link_local
        or getattr(ip, "ipv4_mapped", None)
        or getattr(ip, "sixtofour", None)
    ):
        raise ValueError("Non-public address")
    return socket.socket(family, kind, proto)


class Metadata(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.inside = False
        self.title = ""
        self.description = ""

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "title":
            self.inside = True
        values = dict(attrs)
        if tag == "meta" and (values.get("name") or "").lower() == "description":
            self.description = (values.get("content") or "").strip()[:4000]

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.inside = False

    def handle_data(self, data: str) -> None:
        if self.inside:
            self.title = (self.title + data)[:300]


async def enrich(url: HttpUrl) -> Metadata:
    if url.port not in (80, 443) or url.username or url.password:
        raise HTTPException(
            422, "Only public web URLs on standard ports can be enriched."
        )
    try:
        async with (
            asyncio.timeout(3),
            ClientSession(
                connector=TCPConnector(socket_factory=public_socket),
                cookie_jar=DummyCookieJar(),
                trust_env=False,
                auto_decompress=False,
                headers={"Accept-Encoding": "identity"},
            ) as client,
            client.get(str(url), allow_redirects=False) as res,
        ):
            if (
                res.status != 200
                or res.content_type != "text/html"
                or res.headers.get("Content-Encoding", "identity") != "identity"
            ):
                raise ValueError("Unsupported response")
            raw = bytearray()
            async for chunk in res.content.iter_chunked(8192):
                raw.extend(chunk)
                if len(raw) >= 131072:
                    break
        meta = Metadata()
        meta.feed(raw.decode("utf-8", errors="replace"))
        return meta
    except (ClientError, ValueError, OSError, TimeoutError, AssertionError) as exc:
        raise HTTPException(
            422, "Metadata unavailable. Save without enrichment."
        ) from exc
