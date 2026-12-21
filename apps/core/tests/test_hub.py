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


def test_habit_lifecycle(api):
    from datetime import UTC, datetime, timedelta

    c, h = api
    base = "/v1/hub/habits"
    name = uuid4().hex
    body = {"name": name, "target_per_period": 2}
    assert c.post(base, headers=scope(c, h, "hub:read"), json=body).status_code == 403
    habit = c.post(base, headers=h, json=body).json()["data"]
    path = base + "/" + habit["id"]
    assert (
        c.get(base, headers=h, params={"q": name}).json()["data"][0]["id"]
        == habit["id"]
    )
    today = datetime.now(UTC).date()

    def check(day, count):
        return c.post(
            path + "/checkin",
            headers=h,
            json={"logged_date": day.isoformat(), "count": count},
        )

    assert check(today + timedelta(days=1), 1).status_code == 422
    assert check(today, 1).json()["data"]["id"] == check(today, 2).json()["data"]["id"]
    assert check(today - timedelta(days=1), 2).status_code == 200
    stats = c.get(path + "/stats", headers=h).json()["data"]
    assert stats["current_streak"] == stats["longest_streak"] == 2
    assert stats["period_count"] == 2
    assert len(stats["heatmap"]) == 90
    assert stats["completion_rate_30d"] == 1
    assert check(today, 0).status_code == 200
    assert c.get(path + "/stats", headers=h).json()["data"]["current_streak"] == 1
    assert c.patch(path, headers=h, json={"is_archived": True}).is_success
    assert check(today, 2).status_code == 409
    assert c.delete(path, headers=h).is_success
    assert c.get(path + "/stats", headers=h).status_code == 404


def test_week_counts():
    from datetime import date, timedelta

    from nexus_core.modules.hub.habits import calculate

    monday = date(2026, 1, 5)
    counts = {monday: 2, monday + timedelta(days=6): 1, monday + timedelta(days=7): 3}
    result = calculate(monday + timedelta(days=14), monday, "weekly", 3, counts)
    assert result["current_streak"] == 2
    assert result["completion_rate_30d"] == 0.6667
    assert (
        calculate(monday + timedelta(days=21), monday, "weekly", 3, counts)[
            "current_streak"
        ]
        == 0
    )


def test_expense_summary(api):
    c, h = api
    path = "/v1/hub/expenses"

    def add(amount, currency="USD", day="2024-02-03"):
        return c.post(
            path,
            headers=h,
            json={
                "amount_minor": amount,
                "currency": currency,
                "category": "Travel",
                "spent_at": day + "T10:00:00Z",
            },
        )

    for invalid in [0, -1, 1.5, True, "10"]:
        assert add(invalid).status_code == 422
    assert add(10, "ZZZ").status_code == 422
    assert add(100, "USD", "2024-01-31").is_success
    first = add(2900)
    assert first.status_code == 201
    assert add(300, "JPY").is_success
    assert add(1234, "KWD").is_success
    summary = c.get(path + "/summary?month=2024-02", headers=h).json()["data"][
        "currencies"
    ]
    assert summary["USD"] == {
        "total_minor": 2900,
        "formatted": "USD 29.00",
        "categories": {"Travel": 2900},
        "daily_average_minor": "100.00",
        "previous_minor": 100,
        "delta_minor": 2800,
    }
    assert summary["JPY"]["formatted"] == "JPY 300"
    assert summary["KWD"]["formatted"] == "KWD 1.234"
    item = path + "/" + first.json()["data"]["id"]
    assert c.patch(item, json={"amount_minor": 12}, headers=h).is_success
    assert (
        c.get(path + "?currency=USD&month=2024-02", headers=h).json()["data"][0][
            "amount_minor"
        ]
        == 12
    )
    assert c.delete(item, headers=h).is_success
    assert not c.get(path + "?currency=USD&month=2024-02", headers=h).json()["data"]


def test_portability(api):
    import csv
    import io
    import json

    from fastapi.testclient import TestClient

    from nexus_core.main import Settings, create_app

    c, h = api
    base = "/v1/hub/"
    assert c.get(base + "export").status_code == 401
    assert (
        c.post(base + "import", json={}, headers=scope(c, h, "hub:read")).status_code
        == 403
    )
    assert c.get(base + "export", headers=scope(c, h, "hub:write")).status_code == 403

    def create(kind, data):
        res = c.post(base + kind, json=data, headers=h)
        assert res.is_success, res.text
        return res.json()["data"]["id"]

    create("bookmarks", {"url": "https://example.org", "title": "=Safe"})
    gone = create("notes", {"title": "Hidden"})
    c.patch(notes + "/" + gone, headers=h, json={"content_md": "Deleted"})
    c.delete(notes + "/" + gone, headers=h)
    note = create("notes", {"title": "Portable", "content_md": "Before"})
    c.patch(notes + "/" + note, headers=h, json={"content_md": "After"})
    habit = create("habits", {"name": "Learn"})
    create("habits/" + habit + "/checkin", {"count": 2})
    create("expenses", {"amount_minor": 500, "currency": "EUR", "category": "Travel"})
    bundle = c.get(base + "export", headers=h).json()["data"]
    assert all(bundle.values())
    assert "api_keys" not in bundle and gone not in json.dumps(bundle)
    csvres = c.get(base + "export?format=csv", headers=h)
    assert csvres.headers["content-type"].startswith("text/csv")
    for kind, record in list(csv.reader(io.StringIO(csvres.text)))[1:]:
        assert json.loads(record) in bundle[kind]
    with TestClient(
        create_app(
            Settings(
                storage_mode="memory",
                cache_mode="memory",
                master_api_key=h["X-API-Key"],
            )
        )
    ) as dest:
        result = dest.post(base + "import", headers=h, json=bundle)
        assert result.status_code == 200, result.text
        assert dest.get(base + "export", headers=h).json()["data"] == bundle
        assert (
            dest.post(
                base + "import", headers=h, json=bundle | {"habits": []}
            ).status_code
            == 422
        )
        bundle["bookmarks"][0]["id"] = str(uuid4())
        assert dest.post(base + "import", headers=h, json=bundle).status_code == 409
        assert (
            dest.get(book + "/" + bundle["bookmarks"][0]["id"], headers=h).status_code
            == 404
        )
