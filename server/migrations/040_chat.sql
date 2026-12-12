-- Community chat (Dec 12, combined proposal §4.3, owners-only feature "chat"): a student and an alum write inside Remy.
-- Requests first: the student's first message is text only and they can't send a second until the alum replies. No "Seen".
-- Every message runs through the scam shield (shared/scamShield.ts); flags are stored with it. server/alumni/chat.ts.
CREATE TABLE IF NOT EXISTS chat_threads (
  id          bigserial PRIMARY KEY,
  student_id  text NOT NULL,
  student     text NOT NULL DEFAULT '',     -- "Maya, sophomore, biology": what the alum sees
  alum_id     text NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
  state       text NOT NULL DEFAULT 'request', -- request (waiting for the alum's first reply), open, declined
  blocked_by  text NOT NULL DEFAULT '',     -- '', student, alum
  student_read timestamptz NOT NULL DEFAULT now(),
  alum_read   timestamptz NOT NULL DEFAULT 'epoch',
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS chat_threads_pair ON chat_threads (student_id, alum_id);
CREATE INDEX IF NOT EXISTS chat_threads_alum ON chat_threads (alum_id, last_at);
CREATE TABLE IF NOT EXISTS chat_messages (
  id         bigserial PRIMARY KEY,
  thread_id  bigint NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  side       text NOT NULL,                 -- student, alum
  body       text NOT NULL DEFAULT '',
  shield     text NOT NULL DEFAULT 'ok',    -- ok, warn, stop
  flags      text NOT NULL DEFAULT '[]',    -- the scam shield's flag ids
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_thread ON chat_messages (thread_id, at);
CREATE TABLE IF NOT EXISTS chat_reports (
  id         bigserial PRIMARY KEY,
  thread_id  bigint NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  message_id bigint,
  side       text NOT NULL,                 -- who reported (student, alum, shield = filed by the scam shield)
  why        text NOT NULL DEFAULT '',
  note       text NOT NULL DEFAULT '',
  state      text NOT NULL DEFAULT 'open',  -- open, done
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_reports_open ON chat_reports (state, at);
-- The age gate: a student says once that they're 18 or older. Under 18 can't chat until a lawyer has looked at it.
CREATE TABLE IF NOT EXISTS chat_age (
  student_id text PRIMARY KEY,
  adult      boolean NOT NULL,
  at         timestamptz NOT NULL DEFAULT now()
);
