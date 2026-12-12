-- Dilan (Dec 12, 4:51 PM UTC): "everything we done before this proposal, make sure its on student view". The alumni hub
-- (Dec 11, migration 035) was the last pre-proposal feature still owners-only. Interview stays locked (Dilan hasn't
-- tested it) and the phone app switch stays with Demetre. Only an existing saved row changes; fresh databases use
-- shared/features.ts.
UPDATE site_settings
SET value = (value::jsonb || '{"alumnihub":"released"}'::jsonb)::text,
    updated_by = 'migration 037 (Dilan, Dec 12)', updated_at = now()
WHERE key = 'features';
