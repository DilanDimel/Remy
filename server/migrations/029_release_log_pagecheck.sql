-- Dilan (Dec 10, 2:41 PM CT): "push all new updates to students". Releases Remy's log (Tracker's Log tab and the Home
-- box), Remy checks your page, and Who to contact (key "contacts", PR #775). Interview
-- stays locked, alumni and the phone app stay owners-only. Same as flipping the switches on Admin → Students, which can
-- still change them afterwards. Only an existing saved row is changed; fresh databases use shared/features.ts.
UPDATE site_settings
SET value = (value::jsonb || '{"log":"released","pagecheck":"released","contacts":"released"}'::jsonb)::text,
    updated_by = 'migration 029 (Dilan, Dec 10)', updated_at = now()
WHERE key = 'features';
