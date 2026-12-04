-- Dilan (Dec 4, 3:12 AM CT): "Push everything to students". The Big Upgrade (with Achievements) and Simpler Remy go out to
-- everyone; Interview, Community and Tracker stay locked (students see them in the menu with a "coming soon" screen) until
-- he has tested them. Same as flipping the switches on Admin → Students, which can still change any of them afterwards.
-- Only an existing saved row is changed, so a fresh database keeps the defaults in shared/features.ts.
UPDATE site_settings
SET value = (value::jsonb || '{"redesign":"released","simple":"released","interview":"locked","community":"locked","tracker":"locked"}'::jsonb)::text,
    updated_by = 'migration 025 (Dilan, Dec 4)', updated_at = now()
WHERE key = 'features';
