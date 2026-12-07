-- Alumni help students (Dec 7, Dilan picked "Yes, build it"): alumni join from an invite link, confirm their email with a
-- code, fill a one-minute "how I can help" card and pick how many students a month they'll take. Students ask from their
-- own mail app; Remy only records the ask so the monthly cap holds. Alumni have no Remy account: a private key (hashed
-- here) lets them come back to their page. server/alumni/alumni.ts. Owners-only first (shared/features.ts "alumni").
CREATE TABLE IF NOT EXISTS alumni_invites (
  token      text PRIMARY KEY,            -- in the link: /alumni?i=<token>
  label      text NOT NULL DEFAULT '',    -- "Delta Sigma Pi", "From Jordan Ellis", "From Maya (student)"
  made_by    text NOT NULL DEFAULT '',    -- owner email, alum id or student id
  opens      integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS alumni (
  id         text PRIMARY KEY,
  email      text NOT NULL UNIQUE,
  key_hash   text NOT NULL DEFAULT '',
  status     text NOT NULL DEFAULT 'new',  -- new (no card yet), pending (no invite: an owner checks), live, paused
  via        text NOT NULL DEFAULT '',     -- the invite token they came from
  card       text NOT NULL DEFAULT '{}',   -- name, school, year, major, title, company, city, helps[], note, reach, linkedin
  cap        integer NOT NULL DEFAULT 3,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS alumni_asks (
  id         bigserial PRIMARY KEY,
  alum_id    text NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
  student_id text NOT NULL,
  student    text NOT NULL DEFAULT '',     -- "Dilan, sophomore, finance": what the alum sees
  topic      text NOT NULL DEFAULT '',
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alumni_asks_alum ON alumni_asks (alum_id, at);
