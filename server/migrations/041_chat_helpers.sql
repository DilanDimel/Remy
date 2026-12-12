-- Community chat, part 2 (Dec 12, owners-only feature "chat"): a younger student can also write to an older student who
-- said yes to helping (alumni_helpers). Same requests-first rules, scam shield, Report and Block. One of alum_id or
-- helper_id is set on each conversation. server/alumni/chat.ts.
ALTER TABLE chat_threads ALTER COLUMN alum_id DROP NOT NULL;
ALTER TABLE chat_threads ADD COLUMN IF NOT EXISTS helper_id text;
CREATE UNIQUE INDEX IF NOT EXISTS chat_threads_helper_pair ON chat_threads (student_id, helper_id) WHERE helper_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS chat_threads_helper ON chat_threads (helper_id, last_at) WHERE helper_id IS NOT NULL;
