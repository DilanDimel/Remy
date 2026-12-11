-- Alumni routing follow-up (Dec 11, Dilan: "the not done, why not fix it?"): an alum or helper can report a question
-- (it stops going out until an owner looks), and helpers get Remy's heads-up email when a question reaches them.
-- why it was reported: unsafe, spam or personal
ALTER TABLE alumni_questions ADD COLUMN IF NOT EXISTS report text NOT NULL DEFAULT '';
-- where the helper's heads-up goes (their own sign-in email)
ALTER TABLE alumni_helpers ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
-- alumni_routes.state also takes 'freed' (someone else answered, or the question closed), so 'passed' means quiet.
