-- Alumni routing (Dec 11, Dilan: "ok go ahead"): a student writes one question, Remy coaches it, then sends it to the 3
-- best-matched alumni (and student helpers while the alumni pool is small). Whoever answers writes back inside Remy; a
-- person who stays quiet 3 days is passed over and the next best match gets it. server/alumni/routing.ts.
CREATE TABLE IF NOT EXISTS alumni_questions (
  id         bigserial PRIMARY KEY,
  student_id text NOT NULL,
  student    text NOT NULL DEFAULT '',
  fields     text NOT NULL DEFAULT '',
  topic      text NOT NULL DEFAULT '',
  body       text NOT NULL DEFAULT '',
  -- open, answered (the student said it helped), closed, removed (an owner took it down)
  state      text NOT NULL DEFAULT 'open',
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alumni_questions_student ON alumni_questions (student_id, at);
-- Who a question went to. who = an alum id (al_...) or a helping student's id; kind says which.
CREATE TABLE IF NOT EXISTS alumni_routes (
  id          bigserial PRIMARY KEY,
  question_id bigint NOT NULL REFERENCES alumni_questions(id) ON DELETE CASCADE,
  who         text NOT NULL,
  kind        text NOT NULL DEFAULT 'alum',
  -- waiting, answered, passed (3 quiet days), cant (they said not this time)
  state       text NOT NULL DEFAULT 'waiting',
  answer      text NOT NULL DEFAULT '',
  at          timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz
);
CREATE INDEX IF NOT EXISTS alumni_routes_who ON alumni_routes (who, state);
CREATE INDEX IF NOT EXISTS alumni_routes_question ON alumni_routes (question_id);
-- Students who said yes to answering younger students' questions in their field.
CREATE TABLE IF NOT EXISTS alumni_helpers (
  student_id text PRIMARY KEY,
  name       text NOT NULL DEFAULT '',
  year       text NOT NULL DEFAULT '',
  fields     text NOT NULL DEFAULT '',
  line       text NOT NULL DEFAULT '',
  active     boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
