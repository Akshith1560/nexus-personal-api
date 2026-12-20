from .base import Repository


async def seed(store: Repository) -> None:
    await store.create(
        "profile_config",
        {
            "id": "default",
            "display_name": "Nexus",
            "headline": "Building in public",
            "bio": "Exploring software and design",
            "location": "",
            "avatar_url": "",
            "links": [],
            "skills": ["Python", "TypeScript"],
            "projects": [{"name": "Nexus Personal API"}],
            "resume_json": {},
        },
    )
    await store.create(
        "live_status",
        {"id": "current", "state": "offline", "message": "", "activity_meta": {}},
    )
    for title, domain in [
        ("The Hobbit", "books"),
        ("Arrival", "movies"),
        ("Portal", "games"),
    ]:
        await store.create(
            "catalog_items",
            {
                "title": title,
                "domain": domain,
                "status": "planned",
                "progress_current": 0,
                "tags": [],
                "review_md": "",
            },
        )
