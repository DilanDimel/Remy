# Remy follows through on tailored applications (Dec 12)

Found in the job-board deep dive: 19 students tailored and 0 marked anything Applied, so follow-up reminders never started. PostHog over 60 days: 7 started tailoring, 7 generated, 3 reviewed changes, 2 approved, 2 exported, 1 saved Tracker. Most drop off between "draft generated" and "approve", and the existing "Did you apply?" asks (ApplyLink, ApplyNudge) only reach students who come back.

`server/coach/nudges.ts`: `followThrough` picks, before any new opening and within the same email budget, a draft left undecided for 1+ day ("Your X draft is waiting") or an approved one still Saved after 2+ days ("Did you send your X application?"), once per application. `markSent` moves the Tracker card to Applied when the student's signed-in page reports Yes (POST /api/nudges/:id), so mail scanners change nothing. App.tsx reloads the workspace after that Yes.
