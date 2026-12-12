-- Student Event Graph (Dec 12 proposal, owners-only key `events`): things Remy keeps nowhere else in the workspace
-- (sign-ins, nudge answers, what Remy sent and whether the student acted). Append-only; deleted with the account and
-- included in the student's data export. shared/knows.ts joins it with the workspace's own records into one timeline.
CREATE TABLE IF NOT EXISTS student_events (
  id      bigserial PRIMARY KEY,
  user_id text NOT NULL,
  at      timestamptz NOT NULL DEFAULT now(),
  kind    text NOT NULL,
  source  text NOT NULL DEFAULT '',
  text    text NOT NULL DEFAULT '',
  data    jsonb
);
CREATE INDEX IF NOT EXISTS student_events_user_at ON student_events (user_id, at DESC);
