from datetime import UTC, datetime, timedelta
from xml.etree import ElementTree


def test_profile(api):
    c, h = api
    url = "/v1/profile"
    assert c.patch(url, json={"bio": "hello"}).status_code == 401
    old = c.get(url).headers["etag"]
    assert c.get(url, headers={"If-None-Match": old}).status_code == 304
    assert c.patch(url, json={"display_name": "Alex"}, headers=h).status_code == 200
    assert c.get(url).headers["etag"] != old
    assert c.get(url + "/resume").json()["basics"]["name"] == "Alex"


def test_presence(api):
    c, h = api
    url = "/v1/profile/status"
    assert c.put(url, json={"state": "coding"}, headers=h).status_code == 200
    svg = c.get("/v1/profile/badge.svg")
    assert "coding" in ElementTree.fromstring(svg.text).attrib["aria-label"]
    c.portal.call(
        c.app.state.store.update,
        "live_status",
        "current",
        {"expires_at": datetime.now(UTC) - timedelta(seconds=5)},
    )
    assert c.get(url).json()["data"]["state"] == "offline"
