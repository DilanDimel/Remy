# Claim guard stress test, every field (Dec 10)

Dilan: the honesty fixes must hold for every student, not his finance profile. Two stress tests:

- `npm run check:claims` (script/claim-stress.ts): 20 very different students (nursing, CS, studio art, trades, education, PhD, international, no resume, hospitality, social work, music, ME, criminal justice, agriculture, veteran, accounting, CC transfer, design; non-English names) x 9 claim kinds x 4 paths + controls. 31,430 cases: 52.0% -> 100.0%.
- script/claim-stress-real.ts on 2,484 real public resumes in 24 fields (data kept out of the repo). 62,034 cases: 95.9% -> 98.4%; invented claims not backed by the resume caught 99.8% (96 left of 52,224); honest lines falsely flagged 0.9%.

Fixed in server/ai/claims.ts, shared/words.ts, shared/remyAsks.ts, server/routes.ts (addFact), Onboarding.tsx.
Holes found: abbreviations vouching for unrelated words ("PSU" = "proficient in SolidWorks and use", "AS" across sentences, "MI"/"US"),
multi-word names/awards/titles passing because their words appear separately, figures vouched by any matching number,
"covers" counting as "oversaw", "Tableau" ~ "table", requests mid-question saved as facts (40% -> 100% caught).
Left lenient on purpose: "Managed" when the resume says "management"; abbreviations on the resume (VP = Vice President).
