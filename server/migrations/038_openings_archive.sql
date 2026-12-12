-- Outcome graph and ghost predictor (owners first, Dec 12): pruneOpenings used to delete a posting 30 days after Remy
-- last saw it, losing how long it had been up. Now the row is copied here first, so Remy keeps each public posting's
-- lifetime (first seen, last seen, last check) for ghost-posting and hiring-calendar estimates. Public postings only:
-- the same columns as checked_openings, nothing about any student.
CREATE TABLE IF NOT EXISTS openings_archive (
  url           text NOT NULL,
  title         text NOT NULL,
  company       text NOT NULL,
  company_key   text NOT NULL,
  kind          text NOT NULL DEFAULT 'job',
  location      text NOT NULL DEFAULT '',
  industry      text NOT NULL DEFAULT '',
  career_path   text NOT NULL DEFAULT '',
  source_name   text NOT NULL DEFAULT '',
  first_seen    timestamptz NOT NULL,
  last_seen     timestamptz NOT NULL,
  times_seen    integer NOT NULL DEFAULT 1,
  last_checked  timestamptz,
  check_result  text,
  archived_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (url, first_seen)
);
CREATE INDEX IF NOT EXISTS openings_archive_company ON openings_archive(company_key);
