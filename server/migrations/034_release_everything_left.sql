-- Dilan (Dec 11, 9:25 PM UTC): "push everything else that we worked on to students side, and release it". Releases
-- alumni questions and routing, meeting notes in Tracker, and the cover letter coach to students. Interview stays locked
-- (Dilan: not tested yet) and the phone app switch stays with Demetre. Same as flipping the switches on Admin → Feature
-- releases, which can still change them afterwards. Only an existing saved row is changed; fresh databases use
-- shared/features.ts.
UPDATE site_settings
SET value = (value::jsonb || '{"alumni":"released","meetings":"released","coverletter":"released"}'::jsonb)::text,
    updated_by = 'migration 034 (Dilan, Dec 11)', updated_at = now()
WHERE key = 'features';
