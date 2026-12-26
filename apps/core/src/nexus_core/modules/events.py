from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection

from ..storage.models import now, webhook_deliveries, webhooks


async def enqueue(conn: AsyncConnection, event: str, ident: str) -> None:
    for hook in (
        await conn.execute(
            select(webhooks).where(
                webhooks.c.is_active.is_(True), webhooks.c.deleted_at.is_(None)
            )
        )
    ).mappings():
        if event in hook.events:
            await conn.execute(
                webhook_deliveries.insert().values(
                    webhook_id=hook.id,
                    event_type=event,
                    payload={"id": ident},
                    attempts=0,
                    next_retry_at=now(),
                )
            )
