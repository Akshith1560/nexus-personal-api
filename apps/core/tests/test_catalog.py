url = "/v1/catalog"


def test_visibility(api):
    c, h = api
    body = {"title": "Secret", "domain": "books", "is_public": False, "rating": 10}
    assert c.post(url, json=body).status_code == 401
    ident = c.post(url, json=body, headers=h).json()["data"]["id"]
    assert c.get(url + "/" + ident).status_code == 404
    assert "Secret" not in c.get(url + "/stats").text
    assert not c.get(url + "?q=Secret").json()["data"]
    assert c.get(url + "?q=Secret", headers=h).json()["data"][0]["id"] == ident


def test_items(api):
    c, h = api
    for title in ["One", "Two"]:
        assert (
            c.post(
                url,
                headers=h,
                json={"title": title, "domain": "custom", "tags": ["test"]},
            ).status_code
            == 201
        )
    page = c.get(url + "?limit=1&tag=test").json()
    item = url + "/" + page["data"][0]["id"]
    assert (
        c.get(
            url,
            params={"cursor": page["meta"]["pagination"]["next_cursor"], "tag": "test"},
        ).json()["data"][0]["title"]
        == "One"
    )
    assert c.patch(item, headers=h, json={"rating": 11}).status_code == 422
    assert (
        c.patch(item, headers=h, json={"rating": 9, "status": "completed"}).status_code
        == 200
    )
    assert c.get(url + "/stats").json()["data"]["average_rating"] == 9
    assert c.delete(item, headers=h).status_code == 200
    assert c.get(item).status_code == 404


def test_revoked_replay(api):
    c, h = api
    key = c.post(
        "/v1/auth/keys", headers=h, json={"name": "writer", "scopes": ["catalog:write"]}
    ).json()["data"]
    headers = {"X-API-Key": key["key"], "Idempotency-Key": "repeat"}
    body = {"domain": "games", "title": "Test"}
    assert c.post(url, json=body, headers=headers).status_code == 201
    assert (
        c.post(url, json=body, headers=headers).headers["X-Idempotent-Replay"] == "true"
    )
    c.delete("/v1/auth/keys/" + key["id"], headers=h)
    assert c.post(url, json=body, headers=headers).status_code == 401
