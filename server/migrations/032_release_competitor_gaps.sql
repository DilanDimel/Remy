-- Dilan (Dec 11, 1:26 AM UTC, to the coordinator's plan): "ok go ahead, not 5". Releases the five gaps from the competitor
-- research to students: follow-ups (#792), Your dates on My Path (#794), early programs and international mode (#795),
-- and After the offer (#797). Interview stays locked ("not 5"). Same as flipping the switches on Admin → Feature releases,
-- which can still change them afterwards. Only an existing saved row is changed; fresh databases use shared/features.ts.
UPDATE site_settings
SET value = (value::jsonb || '{"followups":"released","plan":"released","programs":"released","intl":"released","lastmile":"released"}'::jsonb)::text,
    updated_by = 'migration 032 (Dilan, Dec 11)', updated_at = now()
WHERE key = 'features';
