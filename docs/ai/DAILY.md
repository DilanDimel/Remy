# Daily summary: Thursday, Dec 10, 2026

Everything below shipped Thursday, Dec 10 (Central time): 40 PRs. The theme: Tracker, Community, Remy's log, contacts, follow-ups and After the offer reached students, and Jobs now tags every opening to a field.

## Shipped
Released to students
- #773: Tracker and Community. #770: clear Tracker filter labels.
- #776: Remy's log, Who to contact and Remy checks your page.
- #779: Hear it on Remy's chat replies (same Arthur voice; #767 was the owners' first cut).
- #799: follow-ups, Your dates, early programs, international mode and After the offer.

Owners first
- #774 Remy's log; #775 who to contact on each job; #785 meeting notes into Tracker and person history in Community.
- #792 follow-ups on sent applications; #794 My Path dates; #795 early programs and international mode; #797 After the offer.
- #800 alumni routing (3 best-matched alumni, pass on after 3 quiet days); #802 report, helper heads-up, Polish with Remy.

Jobs
- #782 search finds more, cards show when Remy found each job; #784 Home's next step opens a real job.
- #789, #791, #803 coverage meter by field and region; #793, #798, #801, #804, #805 every opening tagged to the right majors (untagged now 0%).
- #796 every federal student role (one USAJOBS board per state); #806 42 more employers for the thinnest fields.

Look and feel
- #768, #771 smooth motion on clicks and inside tabs; #769 My Path as a tree; #772 one Remy logo, per-page tab titles, "r." icon; #778 colored menu icons.

Fixes and checks
- #780 Remy checks before adding new claims; #788 claim guard stress test (20 student types, 2,484 real resumes).
- #781 owners' dashboard cards no longer cut off; #783 Jobs page no longer crashes crossing the phone width (from the error board).
- #786 shorter start (3-stop tour); #787 counts sign-up starts and failed sign-ins; #790 setup places fit students outside Texas and the US.
- #777 team hours for Dec 10.

## Open
- No open PRs. Error board: only the old "Slow: took over 8 seconds".

## Touched native/ or the database
- Database: six new migrations. 028 (#773 release Tracker and Community), 029 (#776 release log, contacts, page check), 030 (#785 meeting notes), 031 (#800 alumni routing), 032 (#799 release follow-ups and the rest), 033 (#802 alumni report).
- native/: one line in a test (#773 updated `native/src/lib/rules.test.ts` for the release switch). No app screens changed.
