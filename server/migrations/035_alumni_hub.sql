-- Alumni hub, part 1 (Dec 11, Dilan picked "Impact, Hiring, student strip"; owners-only feature "alumnihub").
-- What the student did after an alum helped them (applied, interview, offer, plan), chosen when they say thanks.
ALTER TABLE alumni_asks ADD COLUMN IF NOT EXISTS next text NOT NULL DEFAULT '';
-- "My team is hiring" notes. Every note links the public posting (a referral is never the only way in) and ends after 30 days.
CREATE TABLE IF NOT EXISTS alumni_jobs (
  id         bigserial PRIMARY KEY,
  alum_id    text NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT '',
  place      text NOT NULL DEFAULT '',
  link       text NOT NULL DEFAULT '',
  note       text NOT NULL DEFAULT '',
  refer      integer NOT NULL DEFAULT 0,   -- referrals a month the alum offers for this role (0 = none)
  at         timestamptz NOT NULL DEFAULT now(),
  ends_at    timestamptz NOT NULL DEFAULT now() + interval '30 days',
  closed     boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS alumni_jobs_alum ON alumni_jobs (alum_id, ends_at);
-- A student's referral ask, only after that alum answered them. The alum marks it referred or not.
CREATE TABLE IF NOT EXISTS alumni_referrals (
  id         bigserial PRIMARY KEY,
  job_id     bigint NOT NULL REFERENCES alumni_jobs(id) ON DELETE CASCADE,
  alum_id    text NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
  student_id text NOT NULL,
  student    text NOT NULL DEFAULT '',
  at         timestamptz NOT NULL DEFAULT now(),
  state      text NOT NULL DEFAULT 'open'  -- open, referred, no
);
CREATE UNIQUE INDEX IF NOT EXISTS alumni_referrals_once ON alumni_referrals (job_id, student_id);
CREATE INDEX IF NOT EXISTS alumni_referrals_alum ON alumni_referrals (alum_id, at);
