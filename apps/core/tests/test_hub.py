import socket
from uuid import uuid4

import pytest

from nexus_core.modules.hub.enrich import Metadata, public_socket

book = "/v1/hub/bookmarks"
notes = "/v1/hub/notes"


def scope(client, root, permission):
    key = client.post(
        "/v1/auth/keys", headers=root, json={"name": "hub", "scopes": [permission]}
    ).json()["data"]
    return {"X-API-Key": key["key"]}


@pytest.mark.parametrize(
    ("path", "body"),
    [(book, {"url": "https://example.org"}), (notes, {"title": "Hello"})],
)
def test_private(api, path, body):
    c, h = api
    read = scope(c, h, "hub:read")
    write = scope(c, h, "hub:write")
    assert c.get(path).status_code == 401
    assert c.get(path, headers=write).status_code == 403
    assert c.post(path, json=body, headers=read).status_code == 403
    headers = write | {"Idempotency-Key": "save"}
    first = c.post(path, json=body, headers=headers)
    assert first.status_code == 201, first.text
    assert c.post(path, json=body, headers=headers).content == first.content
    res = c.get(path + "/" + first.json()["data"]["id"], headers=read)
    assert res.status_code == 200
    assert "no-store" in res.headers["cache-control"]


def test_bookmarks(api):
    c, h = api
    marker = uuid4().hex
    for title in ["First", "Second"]:
        res = c.post(
            book,
            headers=h,
            json={"url": "https://example.org", "title": title, "tags": [marker]},
        )
        assert res.status_code == 201, res.text
    page = c.get(book, params={"tag": marker, "limit": 1}, headers=h).json()
    url = book + "/" + page["data"][0]["id"]
    assert page["data"][0]["title"] == "Second"
    assert (
        c.get(
            book,
            params={"tag": marker, "cursor": page["meta"]["pagination"]["next_cursor"]},
            headers=h,
        ).json()["data"][0]["title"]
        == "First"
    )
    assert (
        c.patch(url, headers=h, json={"is_favorite": True, "is_read": True}).status_code
        == 200
    )
    assert (
        len(
            c.get(
                book,
                params={
                    "tag": marker,
                    "is_read": True,
                    "is_favorite": True,
                    "q": "sec",
                },
                headers=h,
            ).json()["data"]
        )
        == 1
    )
    assert c.delete(url, headers=h).status_code == 200
    assert c.get(url, headers=h).status_code == 404
    assert c.post(url + "/restore", headers=h).status_code == 200
    assert c.get(url, headers=h).json()["data"]["is_read"]


@pytest.mark.parametrize(
    "url", ["file:///not-valid", "https://user@example.org", "javascript:void(0)"]
)
def test_invalid_links(api, url):
    c, h = api
    assert c.post(book, headers=h, json={"url": url}).status_code == 422


@pytest.mark.parametrize(
    "host",
    [
        "127.0.0.1",
        "10.0.0.1",
        "::1",
        "::ffff:127.0.0.1",
        "169.254.169.254",
        "224.0.0.1",
    ],
)
def test_socket_policy(host):
    with pytest.raises(ValueError):
        public_socket((socket.AF_INET, socket.SOCK_STREAM, 0, "", (host, 80)))


def test_enrichment(api, monkeypatch):
    c, h = api
    assert (
        c.post(
            book + "?auto_enrich=true", headers=h, json={"url": "http://127.0.0.1"}
        ).status_code
        == 422
    )

    async def example(url):
        parser = Metadata()
        parser.feed(
            '<title>Design &amp; tools</title><meta name="description" content="Read later">'
        )
        return parser

    monkeypatch.setattr("nexus_core.modules.hub.router.enrich", example)
    result = c.post(
        book + "?auto_enrich=true", headers=h, json={"url": "https://example.org"}
    ).json()["data"]
    assert result["title"] == "Design & tools" and result["description"] == "Read later"


def test_notes(api):
    c, h = api
    body = {"title": "First note", "content_md": "original"}
    row = c.post(notes, headers=h, json=body).json()["data"]
    assert row["slug"].startswith("first-note-")
    assert (
        c.post(notes, headers=h, json=body | {"slug": row["slug"]}).status_code == 409
    )
    path = notes + "/" + row["id"]
    assert c.patch(path, headers=h, json={"content_md": None}).status_code == 422
    for i in range(2):
        result = c.patch(
            path, headers=h, json={"content_md": str(i), "is_pinned": True}
        )
        assert result.json()["data"]["version"] == i + 2
    assert [
        x["content_md"] for x in c.get(path + "/revisions", headers=h).json()["data"]
    ] == ["0", "original"]
    assert c.delete(path, headers=h).status_code == 200
    assert c.get(path + "/revisions", headers=h).status_code == 404


@pytest.mark.parametrize("status", [302, 307, 504])
def test_enrichment_never_follows_redirects_or_saves_failed_reads(
    api, monkeypatch, status
):
    from contextlib import asynccontextmanager
    from types import SimpleNamespace

    from aiohttp import ClientSession

    calls = []

    @asynccontextmanager
    async def get(self, url, *, allow_redirects):
        calls.append((url, allow_redirects))
        if status == 504:
            raise TimeoutError
        yield SimpleNamespace(
            status=status, headers={"Location": "https://elsewhere.example/"}
        )

    monkeypatch.setattr(ClientSession, "get", get)
    c, h = api
    marker = uuid4().hex
    res = c.post(
        book + "?auto_enrich=true",
        headers=h,
        json={"title": marker, "url": "https://example.org/"},
    )
    assert res.status_code == 422
    assert calls == [("https://example.org/", False)]
    assert c.get(book, params={"q": marker}, headers=h).json()["data"] == []
