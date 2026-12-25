from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    UniqueConstraint,
)

metadata = MetaData()


def now() -> datetime:
    return datetime.now(UTC)


api_keys = Table(
    "api_keys",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("name", String, nullable=False),
    Column("key_prefix", String, index=True, nullable=False),
    Column("key_hash", String, unique=True, nullable=False),
    Column("scopes", JSON, nullable=False),
    Column("rate_limit_rpm", Integer, nullable=False),
    Column("last_used_at", DateTime(timezone=True), nullable=True),
    Column("expires_at", DateTime(timezone=True), nullable=True),
    Column("revoked_at", DateTime(timezone=True), nullable=True),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
refresh_tokens = Table(
    "refresh_tokens",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("token_hash", String, unique=True, nullable=False),
    Column("subject", String, nullable=False),
    Column("scopes", JSON, nullable=False),
    Column("expires_at", DateTime(timezone=True), nullable=False),
    Column("revoked_at", DateTime(timezone=True), nullable=True),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
profile_config = Table(
    "profile_config",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("display_name", String, nullable=False),
    Column("headline", String, nullable=False),
    Column("bio", String, nullable=False),
    Column("location", String, nullable=False),
    Column("avatar_url", String, nullable=False),
    Column("links", JSON, nullable=False),
    Column("skills", JSON, nullable=False),
    Column("projects", JSON, nullable=False),
    Column("resume_json", JSON, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
live_status = Table(
    "live_status",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("state", String, nullable=False),
    Column("message", String, nullable=False),
    Column("activity_meta", JSON, nullable=False),
    Column("expires_at", DateTime(timezone=True), nullable=True),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
bookmarks = Table(
    "bookmarks",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("url", String, nullable=False),
    Column("title", String, nullable=False),
    Column("description", String, nullable=False),
    Column("favicon_url", String, nullable=True),
    Column("tags", JSON, nullable=False),
    Column("is_read", Boolean, nullable=False),
    Column("is_favorite", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
notes = Table(
    "notes",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("slug", String, unique=True, nullable=False),
    Column("title", String, nullable=False),
    Column("content_md", String, nullable=False),
    Column("tags", JSON, nullable=False),
    Column("is_pinned", Boolean, nullable=False),
    Column("version", Integer, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
note_revisions = Table(
    "note_revisions",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("note_id", String, ForeignKey("notes.id"), nullable=False),
    Column("version", Integer, nullable=False),
    Column("content_md", String, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
habits = Table(
    "habits",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("name", String, nullable=False),
    Column("description", String, nullable=False),
    Column("cadence", String, nullable=False),
    Column("target_per_period", Integer, nullable=False),
    Column("color", String, nullable=False),
    Column("is_archived", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
habit_logs = Table(
    "habit_logs",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("habit_id", String, ForeignKey("habits.id"), nullable=False),
    Column("logged_date", Date, nullable=False),
    Column("count", Integer, nullable=False),
    Column("note", String, nullable=False),
    UniqueConstraint("habit_id", "logged_date"),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
expenses = Table(
    "expenses",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("amount_minor", Integer, nullable=False),
    Column("currency", String, nullable=False),
    Column("category", String, nullable=False),
    Column("merchant", String, nullable=False),
    Column("note", String, nullable=False),
    Column("spent_at", DateTime(timezone=True), nullable=False),
    Column("tags", JSON, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
prompt_templates = Table(
    "prompt_templates",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("slug", String, unique=True, nullable=False),
    Column("name", String, nullable=False),
    Column("description", String, nullable=False),
    Column("system_prompt", String, nullable=False),
    Column("user_template", String, nullable=False),
    Column("variables", JSON, nullable=False),
    Column("default_model", String, nullable=False),
    Column("temperature", Float, nullable=False),
    Column("version", Integer, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
ai_runs = Table(
    "ai_runs",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("template_slug", String, nullable=True),
    Column("provider", String, nullable=False),
    Column("model", String, nullable=False),
    Column("input_tokens", Integer, nullable=False),
    Column("output_tokens", Integer, nullable=False),
    Column("latency_ms", Integer, nullable=False),
    Column("status", String, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
webhooks = Table(
    "webhooks",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("name", String, nullable=False),
    Column("target_url", String, nullable=False),
    Column("secret_hash", String, nullable=False),
    Column("secret_ciphertext", String, nullable=True),
    Column("events", JSON, nullable=False),
    Column("is_active", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
webhook_deliveries = Table(
    "webhook_deliveries",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("webhook_id", String, ForeignKey("webhooks.id"), nullable=False),
    Column("event_type", String, nullable=False),
    Column("payload", JSON, nullable=False),
    Column("status_code", Integer, nullable=True),
    Column("attempts", Integer, nullable=False),
    Column("next_retry_at", DateTime(timezone=True), nullable=True),
    Column("delivered_at", DateTime(timezone=True), nullable=True),
    Column("last_error", String, nullable=True),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
catalog_items = Table(
    "catalog_items",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("domain", String, nullable=False),
    Column("title", String, nullable=False),
    Column("external_id", String, nullable=True),
    Column("cover_url", String, nullable=True),
    Column("status", String, nullable=False),
    Column("rating", Integer, nullable=True),
    Column("progress_current", Integer, nullable=False),
    Column("progress_total", Integer, nullable=True),
    Column("tags", JSON, nullable=False),
    Column("review_md", String, nullable=False),
    Column("is_public", Boolean, default=True, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
audit_logs = Table(
    "audit_logs",
    metadata,
    Column("id", String, primary_key=True, default=lambda: str(uuid4())),
    Column("actor_type", String, nullable=False),
    Column("actor_id", String, nullable=False),
    Column("action", String, nullable=False),
    Column("resource_type", String, nullable=False),
    Column("resource_id", String, nullable=False),
    Column("request_id", String, nullable=False),
    Column("ip_address", String, nullable=False),
    Column("metadata", JSON, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column(
        "updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now
    ),
    Column("deleted_at", DateTime(timezone=True)),
)
