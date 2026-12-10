-- Meeting notes into Tracker (Dec 10, Dilan picked "Upload + connector + history"): notes apps a student connects and the
-- meetings Remy pulled from them, waiting to be reviewed. server/meetings/links.ts. Owners-only first (shared/features.ts
-- "meetings"). Tokens and notes are encrypted (AES-GCM) before they're stored.
CREATE TABLE IF NOT EXISTS meeting_links (
  user_id      text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tool         text NOT NULL,                -- granola, otter, readai, fireflies, fathom
  data         text NOT NULL,                -- encrypted JSON: OAuth client, tokens, sign-in state; Fathom's webhook secret
  connected    boolean NOT NULL DEFAULT false,
  hook         text UNIQUE,                  -- Fathom only: the private part of the webhook link
  pulled_at    timestamptz,
  connected_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tool)
);
CREATE TABLE IF NOT EXISTS meeting_inbox (
  id         text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source     text NOT NULL,
  ext_id     text NOT NULL,                  -- the app's meeting id, so a meeting is pulled once
  title      text NOT NULL,
  on_date    text NOT NULL,                  -- YYYY-MM-DD
  minutes    integer,
  body       text NOT NULL,                  -- encrypted notes; emptied once read or dismissed, row deleted after 14 days
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, source, ext_id)
);
