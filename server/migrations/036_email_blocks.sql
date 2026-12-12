-- Addresses Resend reported as hard-bounced or marked as spam (POST /api/email/events). Remy stops automatic email to
-- them and sends sign-in codes through the fallback sender, since Resend won't deliver to them again.
CREATE TABLE IF NOT EXISTS email_blocks (
  email  text PRIMARY KEY,
  kind   text NOT NULL,
  detail text NOT NULL DEFAULT '',
  at     timestamptz NOT NULL DEFAULT now()
);
