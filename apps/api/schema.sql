CREATE TABLE IF NOT EXISTS snapshots (
 id TEXT PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
 payload TEXT NOT NULL CHECK (length(payload) BETWEEN 56 AND 1800000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS snapshots_age ON snapshots (created_at);
