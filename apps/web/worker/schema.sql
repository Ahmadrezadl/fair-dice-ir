-- fairdice.ir schema (idempotent). Applied by worker/migrate.mjs on every deploy.

CREATE TABLE IF NOT EXISTS kv (
  key   text PRIMARY KEY,
  value text NOT NULL
);

-- Commitment notary: first registration of a hash wins.
CREATE TABLE IF NOT EXISTS commitments (
  hash          text PRIMARY KEY,
  label         text,
  registered_at timestamptz NOT NULL DEFAULT now(),
  signature     text NOT NULL
);

-- Short links for proof tokens.
CREATE TABLE IF NOT EXISTS proofs (
  id         text PRIMARY KEY,
  token      text NOT NULL UNIQUE,
  game       text,
  draws      integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Beacon: a hash chain per period. secret_seed never leaves the server.
CREATE TABLE IF NOT EXISTS beacon_chains (
  id          serial PRIMARY KEY,
  secret_seed text NOT NULL,
  anchor      text NOT NULL,
  length      integer NOT NULL,
  start_round bigint NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS beacon_rounds (
  round            bigint PRIMARY KEY,
  chain_id         integer NOT NULL REFERENCES beacon_chains(id),
  chain_index      integer NOT NULL,
  time             timestamptz NOT NULL,
  chain_value      text NOT NULL,
  drand_round      bigint,
  drand_randomness text,
  output           text NOT NULL,
  signature        text NOT NULL,
  published_at     timestamptz NOT NULL DEFAULT now()
);

-- Public draws (lotteries, giveaways, brackets).
CREATE TABLE IF NOT EXISTS draws (
  id            text PRIMARY KEY,
  title         text NOT NULL,
  description   text,
  organizer     text,
  mode          text NOT NULL CHECK (mode IN ('winners', 'order', 'groups')),
  pick          integer NOT NULL,
  entries       jsonb,
  range_start   bigint,
  range_end     bigint,
  entry_count   bigint NOT NULL,
  entries_hash  text NOT NULL,
  beacon_round  bigint NOT NULL,
  draw_at       timestamptz NOT NULL,
  listed        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  result        jsonb,
  completed_at  timestamptz
);
-- v1.1: version 2 draws use client seed "draw:<entries_hash>" and sorted entries.
ALTER TABLE draws ADD COLUMN IF NOT EXISTS version smallint NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS draws_listed_idx ON draws (created_at DESC) WHERE listed;
CREATE INDEX IF NOT EXISTS draws_pending_idx ON draws (beacon_round) WHERE result IS NULL;

-- Shared dice rooms.
CREATE TABLE IF NOT EXISTS rooms (
  id             text PRIMARY KEY,
  name           text NOT NULL,
  preset         text NOT NULL,
  epoch          integer NOT NULL DEFAULT 1,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS room_epochs (
  room_id     text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  epoch       integer NOT NULL,
  server_seed text NOT NULL,
  commitment  text NOT NULL,
  client_seed text NOT NULL,
  log         jsonb NOT NULL DEFAULT '[]'::jsonb,
  next_nonce  integer NOT NULL DEFAULT 0,
  started_at  timestamptz NOT NULL DEFAULT now(),
  revealed_at timestamptz,
  token       text,
  PRIMARY KEY (room_id, epoch)
);

-- v1.1: each epoch's commitment is timestamped first, then the first beacon round after it is mixed
-- into the client seed. Rolls wait until that round is published ("sealing").
ALTER TABLE room_epochs ADD COLUMN IF NOT EXISTS committed_at timestamptz;
ALTER TABLE room_epochs ADD COLUMN IF NOT EXISTS beacon_round bigint;
ALTER TABLE room_epochs ADD COLUMN IF NOT EXISTS beacon_output text;

CREATE TABLE IF NOT EXISTS room_events (
  id         bigserial PRIMARY KEY,
  room_id    text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  epoch      integer NOT NULL,
  kind       text NOT NULL,
  actor      text NOT NULL,
  nonce      integer,
  code       text,
  params     jsonb,
  result     jsonb,
  labels     jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_events_room_idx ON room_events (room_id, id);
