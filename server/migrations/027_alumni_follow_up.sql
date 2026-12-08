-- Alumni round 2 (Dec 8, Dilan: "how we can make it better"): every ask gets an ending. The student says whether the alum
-- replied (and can share one line of what happened, which the alum sees), the alum can mark an ask answered or say they
-- can't help (that frees the slot), asks nobody closes count as no reply after 14 days. Alumni can turn off the email
-- Remy sends them when a student asks. server/alumni/alumni.ts.
-- open, replied, quiet, answered, cant
ALTER TABLE alumni_asks ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'open';
-- the student's line for the alum
ALTER TABLE alumni_asks ADD COLUMN IF NOT EXISTS outcome text NOT NULL DEFAULT '';
ALTER TABLE alumni_asks ADD COLUMN IF NOT EXISTS closed_at timestamptz;
-- email me when a student asks
ALTER TABLE alumni ADD COLUMN IF NOT EXISTS notify boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS alumni_asks_student ON alumni_asks (student_id, at);
