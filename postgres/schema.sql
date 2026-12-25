CREATE SCHEMA IF NOT EXISTS aurelia;
CREATE TABLE IF NOT EXISTS aurelia.accounts (
 username text PRIMARY KEY, name text NOT NULL, role text NOT NULL,
 secret text NOT NULL, enabled smallint NOT NULL DEFAULT 1 CHECK (enabled IN (0,1))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_hotel_owner ON aurelia.accounts(role) WHERE role='Owner';
CREATE TABLE IF NOT EXISTS aurelia.sessions (
 id text PRIMARY KEY, username text NOT NULL REFERENCES aurelia.accounts(username) ON DELETE CASCADE,
 expires_ms bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS aurelia_session_username ON aurelia.sessions(username);
CREATE INDEX IF NOT EXISTS session_expiry ON aurelia.sessions(expires_ms);
CREATE TABLE IF NOT EXISTS aurelia.alerts (id text PRIMARY KEY, subscription text NOT NULL);
CREATE TABLE IF NOT EXISTS aurelia.throttle (id text PRIMARY KEY, counter integer NOT NULL);
CREATE TABLE IF NOT EXISTS aurelia.hotel (
 id integer PRIMARY KEY CHECK (id=1),
 data jsonb NOT NULL CHECK (jsonb_typeof(data)='object' AND data ? 'rev')
);
