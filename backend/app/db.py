from __future__ import annotations
import sqlite3
from contextlib import contextmanager
from app.config import DB_PATH


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=30000")
    return conn


@contextmanager
def db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# 旧库补列用：列名 -> 列定义（带默认值，老行自动回填）
_PENDING_COLUMNS = {
    "policy": [
        ("key_mode", "TEXT NOT NULL DEFAULT '只认摘要'"),
    ],
    "changes": [
        ("module_id", "INTEGER"),
        ("module_name", "TEXT NOT NULL DEFAULT ''"),
    ],
    "cache_entries": [
        ("key_path", "TEXT NOT NULL DEFAULT ''"),
        ("content_digest", "TEXT NOT NULL DEFAULT ''"),
        ("listen_mode", "TEXT NOT NULL DEFAULT ''"),
    ],
    "jobs": [
        ("listen_mode", "TEXT NOT NULL DEFAULT ''"),
        ("key_detail", "TEXT NOT NULL DEFAULT ''"),
    ],
    "artifacts": [
        ("listen_mode", "TEXT NOT NULL DEFAULT ''"),
    ],
}


def _migrate(conn: sqlite3.Connection) -> None:
    for table, cols in _PENDING_COLUMNS.items():
        existing = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
        if not existing:
            continue  # 表还没建，CREATE TABLE 里已含新列
        for name, decl in cols:
            if name not in existing:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {decl}")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_cache_project_key "
        "ON cache_entries(project_id, key_digest, state)"
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_jobs_project_id "
        "ON jobs(project_id, id)"
    )


def init_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS projects (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          active TEXT NOT NULL DEFAULT '是'
        );
        CREATE TABLE IF NOT EXISTS modules (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          path TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS changes (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          path TEXT NOT NULL,
          digest TEXT NOT NULL,
          module_id INTEGER,
          module_name TEXT NOT NULL DEFAULT '',
          state TEXT NOT NULL DEFAULT '待编',
          at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS jobs (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          change_id INTEGER,
          kind TEXT NOT NULL,
          state TEXT NOT NULL,
          cache_hit TEXT NOT NULL DEFAULT '否',
          listen_mode TEXT NOT NULL DEFAULT '',
          key_detail TEXT NOT NULL DEFAULT '',
          at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS cache_entries (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          key_digest TEXT NOT NULL,
          key_path TEXT NOT NULL DEFAULT '',
          content_digest TEXT NOT NULL DEFAULT '',
          listen_mode TEXT NOT NULL DEFAULT '',
          artifact_fp TEXT NOT NULL,
          size_kb INTEGER NOT NULL,
          hits INTEGER NOT NULL DEFAULT 0,
          state TEXT NOT NULL DEFAULT '有效',
          at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS artifacts (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          job_id INTEGER,
          name TEXT NOT NULL,
          fingerprint TEXT NOT NULL,
          listen_mode TEXT NOT NULL DEFAULT '',
          size_kb INTEGER NOT NULL,
          at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS policy (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          max_entries INTEGER NOT NULL,
          ttl_min INTEGER NOT NULL,
          auto_invalidate TEXT NOT NULL DEFAULT '是',
          freeze TEXT NOT NULL DEFAULT '否',
          key_mode TEXT NOT NULL DEFAULT '只认摘要'
        );
        CREATE TABLE IF NOT EXISTS inflight (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          target TEXT NOT NULL,
          state TEXT NOT NULL,
          policy_snap TEXT NOT NULL DEFAULT '',
          at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS events (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          detail TEXT NOT NULL DEFAULT '',
          at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS verify_proj (
          id INTEGER PRIMARY KEY,
          project_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          projection TEXT NOT NULL,
          at TEXT NOT NULL
        );
        """
    )
    _migrate(conn)
