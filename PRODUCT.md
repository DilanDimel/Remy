# Product

<!-- impeccable:product-schema 1 -->
<!-- Written Dec 3, 2026 from README.md, CLAUDE.md, the team's project rules and the Dec 1-3 team feedback. Dilan asked for it to run without an interview, so lines marked (inferred) are assumptions to confirm. -->

## Platform

adaptive

The product ships in three places, each with its own design: the desktop website and the phone website (`client/`, React + Vite, 344 to 690 px wide on phones), and the iPhone and Android app (`native/`, Expo / React Native). The app is never a wrapped website.

## Users

- **College students**, mostly freshmen to seniors at US universities (TCU is the home campus), plus some community college, trade and high-school students (`profile.path`). Many arrive without knowing what they want to do, some without a resume. They use Remy between classes and late at night, often on a phone (inferred from team testing).
- **Owners** (the RemyAI team: Dilan, Lincoln, Ashton, Demetre, Julio) use the same app with an owner view for brand-new features, plus an owners' dashboard.
- Career centers and campus partners are a future audience, not a current user (inferred).

## Product Purpose

Remy is an AI career coach, a fox, who takes a student from "I don't know what I want to do" to an offer: where they stand, the road ahead in their field, real openings they qualify for, and a resume, applications and interviews made ready. Success is real career steps (applications sent, interviews, offers), not time in the app.

## Positioning

- Openings come straight from 90,000+ employers' own career sites, each with a plain answer to "do I qualify, and why".
- Honest by design: every AI rewrite is checked against the student's own words (`server/ai/claims.ts`) and shown as original vs. proposed to accept, edit or reject. Remy never invents a skill, number or title.
- Nothing is sent for the student: outreach opens in their own mail app, and status changes from email wait for them to confirm.

## Operating Context

Students upload a PDF or Word resume (or LinkedIn's PDF), confirm what Remy read, then work across five places in the simpler owner view: Home, Resume, Jobs, Tracker, Calendar, with Ask Remy on every page. Extras (My Path, Interview, rewards, Community) are switched on in Account. Recruiting follows field-specific seasons (engineering and finance hire October to February), shown as typical windows, not deadlines.

## Capabilities and Constraints

- Brand-new features ship owners-only first; fixes and improvements reach students right away. Every change must reach both views on all three places.
- Colours come from tokens in `client/src/index.css`; `npm run check:contract` fails on raw colours.
- Price wording is only "Free during beta".
- Terminology students see: Jobs (not Opportunities), Tracker, Ask Remy, Extras, "typical windows, not deadlines".
- Open decision (Dec 3, 2026): the desktop visual direction. The current peach (fox-soft) card backgrounds are rejected by Dilan; four directions are mocked up and waiting on his pick.

## Brand Commitments

- Name: Remy (the product and the fox), company RemyAI LLC, site remyai.org.
- The fox mascot (`client/src/components/Remy*`, `client/public/remy-scholar.svg`, glasses and a suit) and the "Remy." wordmark with the orange dot are binding identity.
- Voice: plain, warm, short sentences, a coach who speaks when asked (at most one Remy note per page in the simpler view). No hype, no "free AI career coach".
- One orange accent on paper and ink (tokens `--fox`, `--ink`, `--bg`).

## Evidence on Hand

- Real product, live at remyai.org, with real student testing (Julio's testers, Nov 25 to Dec 1) and the team's Dec 1 Granola feedback.
- Resume reading study (12,000 transcripts, real resumes) and job coverage data.
- No testimonials, customer logos, school partnerships or outcome numbers to claim yet. Do not invent them.

## Product Principles

1. Honest before impressive: show the student's own words and where every claim came from.
2. One clear next step: each page leads with the one thing worth doing now.
3. Fewer places, less noise: five places, Remy quiet until asked, game layers optional.
4. The student stays in control: nothing sent or changed without their yes.
5. Works everywhere, designed for each place: desktop, phone web and app each feel native.

## Accessibility & Inclusion

Phones from 344 px wide; light and dark themes; keyboard focus and screen-reader labels on every control (`data-testid` and `aria` on new buttons). Students for whom English is a second language use the Spanish translation and plain wording (inferred from `shared/i18n/`).
