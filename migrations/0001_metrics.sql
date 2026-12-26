-- One row per measured editor visit (server/metrics.ts).
CREATE TABLE od_metrics_1 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  startup_ms REAL NOT NULL,
  mount_ms REAL NOT NULL,
  heap_bytes REAL,
  loaded_bytes REAL NOT NULL,
  transfer_bytes REAL NOT NULL,
  resources INTEGER NOT NULL,
  warm INTEGER NOT NULL,
  ua TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX od_metrics_1_slug_id ON od_metrics_1 (slug, id DESC);
