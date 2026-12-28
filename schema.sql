-- MyMoment data model as SQL.
-- You do NOT need this for the friend test (backend/server.js uses db.json).
-- Use it when you upgrade to a hosted database (Supabase / Neon free Postgres,
-- or SQLite). Postgres syntax; for SQLite change BIGSERIAL -> INTEGER PRIMARY KEY
-- AUTOINCREMENT and TIMESTAMPTZ -> TEXT.

CREATE TABLE photographers (
  id            BIGSERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  display_name  TEXT NOT NULL,
  bio           TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT '',
  specialty     TEXT NOT NULL DEFAULT '',
  owner_key     TEXT,
  followers_base INTEGER NOT NULL DEFAULT 0,
  delivered_base INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE events (
  id              BIGSERIAL PRIMARY KEY,
  photographer_id BIGINT NOT NULL REFERENCES photographers(id),
  name            TEXT NOT NULL,
  city            TEXT NOT NULL DEFAULT '',
  event_date      TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE photos (
  id              BIGSERIAL PRIMARY KEY,
  photographer_id BIGINT NOT NULL REFERENCES photographers(id),
  event_id        BIGINT REFERENCES events(id),
  kind            TEXT NOT NULL DEFAULT 'private' CHECK (kind IN ('public','private')),
  -- In production store the object-storage key/URL here, not the file itself.
  blob_key        TEXT,
  -- Small downscaled JPEG (base64) used only for face matching.
  match_thumb     TEXT,
  caption         TEXT NOT NULL DEFAULT '',
  likes_base      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE likes (
  id          BIGSERIAL PRIMARY KEY,
  photo_id    BIGINT NOT NULL REFERENCES photos(id),
  visitor_key TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (photo_id, visitor_key)
);

CREATE TABLE follows (
  id              BIGSERIAL PRIMARY KEY,
  photographer_id BIGINT NOT NULL REFERENCES photographers(id),
  visitor_key     TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (photographer_id, visitor_key)
);

CREATE TABLE bookings (
  id              BIGSERIAL PRIMARY KEY,
  photographer_id BIGINT NOT NULL REFERENCES photographers(id),
  name            TEXT NOT NULL,
  contact         TEXT NOT NULL DEFAULT '',
  event_type      TEXT NOT NULL,
  event_date      TEXT NOT NULL DEFAULT '',
  city            TEXT NOT NULL DEFAULT '',
  budget          TEXT NOT NULL DEFAULT '',
  message         TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','accepted','declined')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE downloads (
  id          BIGSERIAL PRIMARY KEY,
  photo_id    BIGINT NOT NULL REFERENCES photos(id),
  visitor_key TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
