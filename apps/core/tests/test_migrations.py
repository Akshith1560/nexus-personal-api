from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect

from alembic import command
from nexus_core.storage.models import metadata


def test_migration_round_trip(tmp_path, monkeypatch):
    """Never use a configured application database for the downgrade drill."""
    path = (tmp_path / "schema.sqlite").as_posix()
    monkeypatch.setenv("DATABASE_URL", f"sqlite+aiosqlite:///{path}")
    config = Config("alembic.ini")
    assert len(ScriptDirectory.from_config(config).get_heads()) == 1
    engine = create_engine(f"sqlite:///{path}")
    try:
        command.upgrade(config, "head")
        command.check(config)
        assert set(inspect(engine).get_table_names()) == set(metadata.tables) | {
            "alembic_version"
        }
        command.downgrade(config, "base")
        assert set(inspect(engine).get_table_names()) <= {"alembic_version"}
        command.upgrade(config, "head")
        command.check(config)
    finally:
        engine.dispose()
