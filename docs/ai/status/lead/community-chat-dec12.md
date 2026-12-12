# Community chat with scam shield (Dec 12)

Dilan, Dec 12 ("build it all", combined proposal §4.3 #7): students message alumni inside Remy. Brand-new, so owners-only behind the `chat` switch (Admin → Feature releases) on the website and the app.

- Server: `server/alumni/chat.ts`, migration 038 (`chat_threads`, `chat_messages`, `chat_reports`, `chat_age`), routes `/api/chat*` (student), `/api/alumni/me/chat*` (alum, by key), `/api/admin/chat/reports*`. Requests first (text only, no links/emails/phones, one message until the alum replies; counts against the alum's monthly ask cap). No "Seen". "Usually replies in about N days" from the alum's own replies. Account deletion removes the student's chats.
- Scam shield: `shared/scamShield.ts`. Stop rules (codes, passwords/SSN/bank, pay-to-start, check/gift-card scams) hide the message for the reader and file a report; warn rules (move off Remy, phone numbers, short links, raw links, too-good offers) show a quiet note. Report (5 reasons, blocks by default) and Block/Unblock on both sides; Admin → Alumni has a Chat reports card (close, pause the alum).
- Under 18: students answer once; under-18 students can't chat until a lawyer has looked at it (flagged for Dilan).
- Website: `client/src/components/Chat.tsx`; Community gets Messages / People tabs and a Message button on alum cards; the alum page shows "Messages from students". `.ch-*` CSS at the end of `client/src/index.css`.
- App (native/, Demetre's area; devices thread told): `native/src/components/Chat.tsx`, Messages / People segments on `native/src/app/community.tsx` when `chat` is open. Its own native design (list, full-screen conversation sheet, report bottom sheet).
- Not built: student-to-student chat, Remy as a quiet third person in chats (separate proposal item).
