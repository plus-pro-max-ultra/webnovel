-- v1.7 shared-library schema. One encrypted catalog, explicit per-account key grants,
-- private per-account state. No plaintext books, titles, passwords, or key material
-- beyond sealed envelopes are ever stored.

CREATE TABLE IF NOT EXISTS key_generations (
  generation   INTEGER PRIMARY KEY,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  active       INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0,1)),
  staging      INTEGER NOT NULL DEFAULT 0 CHECK (staging IN (0,1) AND (active=0 OR staging=0))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_staging_generation ON key_generations(staging) WHERE staging=1;
-- At most one active generation.
CREATE UNIQUE INDEX IF NOT EXISTS one_active_generation ON key_generations(active) WHERE active = 1;

CREATE TABLE IF NOT EXISTS accounts (
  id            TEXT PRIMARY KEY,                 -- random id, never the username
  username      TEXT NOT NULL COLLATE NOCASE,
  username_key  TEXT NOT NULL UNIQUE,             -- normalized lookup form
  pass_salt     TEXT NOT NULL,
  pass_hash     TEXT NOT NULL,                    -- PBKDF2 verifier, parameters embedded
  pending       INTEGER NOT NULL DEFAULT 0 CHECK(pending IN (0,1)),
  is_admin      INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0,1)),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  disabled_at   TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS one_admin ON accounts(is_admin) WHERE is_admin=1;

-- Per-account grant of a library key generation: the shared library key wrapped
-- for this account's unlock secret (set at redeem/reissue time by the client).
CREATE TABLE IF NOT EXISTS account_keys (
  account_id    TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  generation    INTEGER NOT NULL REFERENCES key_generations(generation),
  wrapped_key   TEXT NOT NULL,                    -- AES-GCM wrap by account unlock key
  wrap_iv       TEXT NOT NULL,
  recovery_wrapped_key TEXT,                      -- optional wrap by recovery secret
  recovery_iv   TEXT,
  recovery_salt TEXT,                             -- public salt for the recovery KDF
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (account_id, generation)
);

CREATE TABLE IF NOT EXISTS invites (
  id            TEXT PRIMARY KEY,
  claim_hash    TEXT NOT NULL UNIQUE,             -- SHA-256 of the redemption code
  envelope      TEXT NOT NULL,                    -- library key sealed to the fragment-only secret
  envelope_iv   TEXT NOT NULL,
  generation    INTEGER NOT NULL REFERENCES key_generations(generation),
  expires_at    TEXT NOT NULL,
  max_uses      INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  used_count    INTEGER NOT NULL DEFAULT 0,
  revoked_at    TEXT,
  account_id    TEXT REFERENCES accounts(id),     -- reserved account activation or a re-grant
  activation    INTEGER NOT NULL DEFAULT 0 CHECK(activation IN (0,1)),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash    TEXT PRIMARY KEY,                 -- SHA-256 of the bearer cookie
  account_id    TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at    TEXT NOT NULL,
  revoked_at    TEXT
);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);

-- Shared library: one copy, chunked ciphertext, versioned by generation and
-- publication version so a failed publish never disturbs the live one.
CREATE TABLE IF NOT EXISTS publications (
  version       INTEGER PRIMARY KEY,
  generation    INTEGER NOT NULL REFERENCES key_generations(generation),
  published_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  committed     INTEGER NOT NULL DEFAULT 0 CHECK (committed IN (0,1)),
  base_version  INTEGER,
  live          INTEGER NOT NULL DEFAULT 0 CHECK (live IN (0,1))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_live_publication ON publications(live) WHERE live = 1;

CREATE TABLE IF NOT EXISTS catalog_entries (
  version       INTEGER NOT NULL REFERENCES publications(version) ON DELETE CASCADE,
  book_id       TEXT NOT NULL,                    -- random id, not the title
  meta_ct       TEXT NOT NULL,                    -- encrypted title/author/toc/cover meta
  meta_iv       TEXT NOT NULL,
  cipher_version INTEGER NOT NULL,
  chunk_count   INTEGER NOT NULL CHECK (chunk_count >= 0),
  PRIMARY KEY (version, book_id)
);

CREATE TABLE IF NOT EXISTS chunks (
  version       INTEGER NOT NULL,
  book_id       TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  iv            TEXT NOT NULL,
  data          BLOB NOT NULL,                    -- AES-GCM ciphertext, <= ~1 MiB
  PRIMARY KEY (version, book_id, seq),
  FOREIGN KEY (version, book_id) REFERENCES catalog_entries(version, book_id) ON DELETE CASCADE
);

-- Private per-account reading state (progress, settings, bookmarks): one
-- encrypted blob per account, unreadable by admin and by other accounts.
CREATE TABLE IF NOT EXISTS private_state (
  account_id    TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL,
  iv            TEXT NOT NULL,
  data          TEXT NOT NULL,
  revision      INTEGER NOT NULL CHECK(revision>=1),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (account_id, kind)
);

-- Fixed-window rate limiting for login and redeem endpoints.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket        TEXT PRIMARY KEY,                 -- endpoint:ip:window-start
  count         INTEGER NOT NULL DEFAULT 0
);

CREATE TRIGGER IF NOT EXISTS publication_complete BEFORE UPDATE OF committed ON publications
WHEN NEW.committed=1 AND OLD.committed=0 AND (
  (NEW.base_version IS NOT (SELECT version FROM publications WHERE live=1)) OR
  (NEW.generation != (SELECT generation FROM key_generations WHERE active=1) AND (
    NOT EXISTS(SELECT 1 FROM key_generations g WHERE g.generation=NEW.generation AND g.staging=1) OR
    EXISTS (SELECT book_id FROM catalog_entries WHERE version=NEW.base_version EXCEPT SELECT book_id FROM catalog_entries WHERE version=NEW.version) OR
    EXISTS (SELECT book_id FROM catalog_entries WHERE version=NEW.version EXCEPT SELECT book_id FROM catalog_entries WHERE version=NEW.base_version) OR
    EXISTS(SELECT 1 FROM catalog_entries WHERE version=NEW.version AND cipher_version!=NEW.version)
  )) OR
  EXISTS (SELECT 1 FROM catalog_entries e WHERE e.version=NEW.version AND (
    e.chunk_count != (SELECT count(*) FROM chunks WHERE version=e.cipher_version AND book_id=e.book_id)
    OR EXISTS (SELECT 1 FROM chunks WHERE version=e.cipher_version AND book_id=e.book_id AND (seq<0 OR seq>=e.chunk_count))
  ))
) BEGIN SELECT RAISE(ABORT,'invalid draft'); END;

CREATE TABLE IF NOT EXISTS library_control (
  id INTEGER PRIMARY KEY CHECK(id=1),
  paused INTEGER NOT NULL CHECK(paused IN (0,1))
);
INSERT INTO library_control(id,paused) VALUES(1,0) ON CONFLICT(id) DO NOTHING;
