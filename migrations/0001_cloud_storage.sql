-- Stage 3.1: Initial D1 schema for Windows 98 Cloud Storage (Google Drive Personal Storage)
-- Target engine: Cloudflare D1 (SQLite)
-- Migration: 0001_cloud_storage.sql
--
-- Security & Data Rules:
--   - All timestamps are Unix epoch milliseconds (INTEGER).
--   - Google identity primary key is immutable `google_sub` (OIDC `sub`), never email.
--   - Session tokens and CSRF tokens are stored only as SHA-256 hashes, never raw tokens.
--   - OAuth access/refresh tokens in `oauth_tokens` must be encrypted via AES-256-GCM before storage.
--   - No file contents are stored in D1; only metadata pointing to Google Drive file IDs.
--   - Every user-owned row is strictly scoped by `cloud_user_id`.
--   - Existing KV binding `WINDOWS_REGISTRY` and admin authentication are unaffected.

PRAGMA foreign_keys = ON;

-- 1. Cloud user identity (keyed by immutable Google OpenID Connect `sub`)
CREATE TABLE IF NOT EXISTS cloud_users (
  id             TEXT PRIMARY KEY,
  google_sub     TEXT NOT NULL UNIQUE,
  email          TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  display_name   TEXT,
  picture_url    TEXT,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'deleted')),
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL,
  last_login_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cloud_users_email
  ON cloud_users (email);

CREATE INDEX IF NOT EXISTS idx_cloud_users_status
  ON cloud_users (status);

-- 2. Server-side cloud sessions (opaque token never persisted; SHA-256 hash only)
CREATE TABLE IF NOT EXISTS cloud_sessions (
  id              TEXT PRIMARY KEY,
  cloud_user_id   TEXT NOT NULL,
  token_hash      TEXT NOT NULL UNIQUE,
  csrf_token_hash TEXT NOT NULL,
  user_agent      TEXT,
  ip_prefix       TEXT,
  created_at      INTEGER NOT NULL,
  last_seen_at    INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL,
  revoked_at      INTEGER,
  FOREIGN KEY (cloud_user_id) REFERENCES cloud_users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cloud_sessions_user
  ON cloud_sessions (cloud_user_id);

CREATE INDEX IF NOT EXISTS idx_cloud_sessions_expires
  ON cloud_sessions (expires_at);

-- 3. Explicit link between local browser profile IDs and a cloud account
-- Note: `local_profile_id` is NOT globally unique because different browsers/devices
-- can each have a local profile named 'default'. Never authorize solely by `local_profile_id`.
CREATE TABLE IF NOT EXISTS profile_cloud_links (
  id                 TEXT PRIMARY KEY,
  cloud_user_id      TEXT NOT NULL,
  local_profile_id   TEXT NOT NULL,
  local_profile_name TEXT,
  device_label       TEXT,
  sync_enabled       INTEGER NOT NULL DEFAULT 0 CHECK (sync_enabled IN (0, 1)),
  linked_at          INTEGER NOT NULL,
  last_synced_at     INTEGER,
  updated_at         INTEGER NOT NULL,
  UNIQUE (cloud_user_id, local_profile_id),
  FOREIGN KEY (cloud_user_id) REFERENCES cloud_users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_profile_cloud_links_user
  ON profile_cloud_links (cloud_user_id);

-- 4. Google OAuth connection state & Drive quota summary (non-secret metadata only)
CREATE TABLE IF NOT EXISTS google_connections (
  id                TEXT PRIMARY KEY,
  cloud_user_id     TEXT NOT NULL UNIQUE,
  google_sub        TEXT NOT NULL UNIQUE,
  google_email      TEXT NOT NULL,
  scopes            TEXT NOT NULL,
  root_folder_id    TEXT,
  quota_limit_bytes INTEGER CHECK (quota_limit_bytes IS NULL OR quota_limit_bytes >= 0),
  quota_used_bytes  INTEGER CHECK (quota_used_bytes IS NULL OR quota_used_bytes >= 0),
  quota_checked_at  INTEGER,
  status            TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'revoked', 'disconnected', 'error')),
  connected_at      INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  disconnected_at   INTEGER,
  UNIQUE (id, cloud_user_id),
  FOREIGN KEY (cloud_user_id) REFERENCES cloud_users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_google_connections_status
  ON google_connections (status);

-- 5. Encrypted Google OAuth tokens (isolated table; never returned to clients)
-- Encryption (Stage 3.2): AES-256-GCM with fresh 96-bit random IV per write and AAD bound to owner.
-- Composite FK guarantees (connection_id, cloud_user_id) strictly belongs to the same google_connections owner.
CREATE TABLE IF NOT EXISTS oauth_tokens (
  connection_id           TEXT PRIMARY KEY,
  cloud_user_id           TEXT NOT NULL UNIQUE,
  key_version             TEXT NOT NULL DEFAULT 'v1',
  encrypted_refresh_token TEXT,
  refresh_iv              TEXT,
  encrypted_access_token  TEXT,
  access_iv               TEXT,
  access_expires_at       INTEGER,
  token_type              TEXT NOT NULL DEFAULT 'Bearer',
  updated_at              INTEGER NOT NULL,
  FOREIGN KEY (connection_id, cloud_user_id)
    REFERENCES google_connections (id, cloud_user_id) ON DELETE CASCADE
);

-- 6. Google Drive folder metadata cache (ownership strictly scoped by cloud_user_id)
CREATE TABLE IF NOT EXISTS drive_folders (
  id              TEXT PRIMARY KEY,
  cloud_user_id   TEXT NOT NULL,
  drive_folder_id TEXT NOT NULL,
  parent_drive_id TEXT,
  name            TEXT NOT NULL,
  is_app_root     INTEGER NOT NULL DEFAULT 0 CHECK (is_app_root IN (0, 1)),
  trashed         INTEGER NOT NULL DEFAULT 0 CHECK (trashed IN (0, 1)),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  UNIQUE (cloud_user_id, drive_folder_id),
  FOREIGN KEY (cloud_user_id) REFERENCES cloud_users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_drive_folders_user_parent
  ON drive_folders (cloud_user_id, parent_drive_id, trashed);

CREATE INDEX IF NOT EXISTS idx_drive_folders_user_root
  ON drive_folders (cloud_user_id, is_app_root);

-- 7. Google Drive file metadata cache (no file contents stored in D1)
CREATE TABLE IF NOT EXISTS drive_files (
  id              TEXT PRIMARY KEY,
  cloud_user_id   TEXT NOT NULL,
  drive_file_id   TEXT NOT NULL,
  parent_drive_id TEXT,
  name            TEXT NOT NULL,
  mime_type       TEXT NOT NULL,
  size_bytes      INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  md5_checksum    TEXT,
  source          TEXT NOT NULL DEFAULT 'app' CHECK (source IN ('app', 'picker', 'desktop_sync')),
  local_vfs_path  TEXT,
  modified_time   INTEGER,
  trashed         INTEGER NOT NULL DEFAULT 0 CHECK (trashed IN (0, 1)),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  UNIQUE (cloud_user_id, drive_file_id),
  FOREIGN KEY (cloud_user_id) REFERENCES cloud_users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_drive_files_user_parent
  ON drive_files (cloud_user_id, parent_drive_id, trashed);

CREATE INDEX IF NOT EXISTS idx_drive_files_user_name
  ON drive_files (cloud_user_id, name);

CREATE INDEX IF NOT EXISTS idx_drive_files_user_vfs
  ON drive_files (cloud_user_id, local_vfs_path);
