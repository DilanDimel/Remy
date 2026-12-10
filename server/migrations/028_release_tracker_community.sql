-- Dilan (Dec 10, 11:56 AM CT): after testing in owner view, "release it to students" for Tracker and Community.
-- Interview stays locked ("we still need to do a lot"). Same as flipping the switches on Admin → Students, which can
-- still change them afterwards. Only an existing saved row is changed; fresh databases use shared/features.ts.
UPDATE site_settings
SET value = (value::jsonb || '{"tracker":"released","community":"released"}'::jsonb)::text,
    updated_by = 'migration 028 (Dilan, Dec 10)', updated_at = now()
WHERE key = 'features';
