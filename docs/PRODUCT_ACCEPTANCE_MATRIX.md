# StudyMate product acceptance matrix

This is the working delivery register for the 24 product modules. A visible screen or an AI prompt is not sufficient for completion: each module must pass its minimum acceptance scenario, including permission, failure and recovery cases.

Status values below preserve the baseline supplied for this project. Module 11 has been updated to reflect the current development-branch implementation; it is not marked production-complete until the database migration is applied and a live render is verified.

| # | Module | Baseline status | Current delivery status | Minimum acceptance scenario |
|---:|---|---|---|---|
| 1 | Authentication and user management | NOT STARTED | Account JSON export and typed-email deletion endpoints/UI added; cascade, storage cleanup and re-auth acceptance tests still required | Auth, data export and verified account deletion |
| 2 | University-specific academic onboarding | PROTOTYPE | Prototype; institution and course setup need end-to-end verification | Onboarding and manual courses |
| 3 | Intelligent student dashboard | PROTOTYPE | Prototype; progress aggregation not verified | Progress aggregation |
| 4 | Course workspaces | PROTOTYPE | Partial foundation; cross-course isolation needs adversarial tests | Cross-course isolation |
| 5 | AI lecture recording studio | PROTOTYPE | Recording/transcription foundation exists; permission denial, recovery and deletion need tests | Permission denial, recovery, verified deletion |
| 6 | Intelligent note generation and editing | NOT STARTED | Note revision history trigger added; autosave UX and provenance acceptance tests remain | Autosave, provenance and versioning |
| 7 | AI document and textbook intelligence | NOT STARTED | Partial extraction pipeline; scanned-PDF OCR and corrupt-file recovery remain incomplete | Corrupt scan/OCR recovery |
| 8 | Course-aware AI tutor | NOT STARTED | Tutor endpoint and course context exist; citation authorization and abstention need full validation | Authorized citations and abstention |
| 9 | AI diagrams and illustrations | NOT STARTED | Diagram generation prompt/schema exists; rendered output review and accessible alt text remain | Scientific review and accessible alt text |
| 10 | AI audio overviews | NOT STARTED | Audio-script generation exists; audio rendering, transcripts and quotas remain | Transcripts and audio quotas |
| 11 | AI video and animation studio | NOT STARTED | In progress on this branch: course-grounded lesson plan, Veo render job, private storage, WebVTT captions, library history and bounded retry | Render retry and caption sync |
| 12 | Smart flashcards | PROTOTYPE | Basic flashcard generation/storage exists; spaced repetition and offline decks need verification | Spaced repetition and offline decks |
| 13 | AI quizzes and CBT examination centre | PROTOTYPE | Quiz/CBT flow exists; scoring integrity and verified-paper labels need verification | Scoring and verified-paper labels |
| 14 | Adaptive learning and weak-area detection | NOT STARTED | Mastery foundation exists; weakness calculation and recommendation quality need validation | Weakness calculation and recommendations |
| 15 | Personalized study planner | PROTOTYPE | Planner foundation exists; rescheduling and reminder permissions need verification | Rescheduling and reminder permissions |
| 16 | Academic performance and progress analytics | NOT STARTED | Not acceptance-tested | Accurate trends and privacy |
| 17 | Past-question and resource library | NOT STARTED | Existing practice resources need source, rights and takedown workflows | Copyright verification and takedown |
| 18 | Study groups and collaboration | NOT STARTED | Schema foundation exists; sharing, revocation and moderation are not complete | Sharing revocation and moderation |
| 19 | Assignments and academic productivity | PROTOTYPE | Task foundation exists; calendar/deadline synchronization remains | Deadline synchronization |
| 20 | Mobile-first PWA | NOT STARTED | Installable manifest/assets exist; offline queue and offline conflict handling remain | Offline queue and PWA install |
| 21 | Accessibility and personalization | PROTOTYPE | Partial UI work; keyboard, screen-reader and WCAG audit remains | Keyboard, screen reader, WCAG |
| 22 | Freemium subscriptions and payments | NOT STARTED | Subscription schema and Paystack webhook foundation exist; replay-safe entitlements need validation | Paystack webhook replay and entitlements |
| 23 | Administration and institutional management | NOT STARTED | Admin interface and APIs exist; role boundaries and audit coverage need verification | Admin roles and audit |
| 24 | Security, privacy and AI reliability | NOT STARTED | RLS and AI quota foundations exist; penetration, deletion-retention and reliability tests remain | RLS penetration and deletion retention |

## Delivery order

1. Student learning workflows: course-grounded video, notes, document intelligence, tutor, diagrams, audio, flashcards, quizzes and adaptive learning.
2. Core student experience: onboarding, workspaces, dashboard, planner, analytics, assignments, PWA and accessibility.
3. Trust and platform operations: authentication/export/deletion, collaboration permissions, copyright controls, payments, administration, privacy and security verification.

## Current video lesson design

A video request must first retrieve only the signed-in student's processed material for the selected course. The context includes indexed document excerpts, lecture transcript chunks and saved notes. The lesson planner produces a concise narration, visual direction, source IDs and timed caption cues. The video model receives that prepared lesson rather than an ungrounded user prompt. Completed MP4 files and WebVTT captions are stored privately; the job record retains source provenance. Failed renders can be retried up to two times.

The current implementation is a short eight-second visual teaching clip, not yet a multi-scene lecture-length video. The live provider render, deployed migration and playback/caption behaviour still need to be verified before this module can be marked complete.

## Release rule

Do not mark a module complete based only on code presence. Require:
- a passing TypeScript check and production build;
- automated tests for the critical acceptance scenario;
- RLS/ownership checks where user data is involved;
- a real integration test for external providers and storage;
- evidence that failure and recovery paths work.


## 2026-12-16 — Account privacy and note revision foundations

- Added an authenticated JSON account export covering profile, courses, notes and revisions, sources/chunks, transcripts, flashcards, assessments, study tasks, AI records and generated-video job metadata.
- Added a typed-email account deletion flow and student-facing Account & privacy page. Private source/video objects are cleaned before deleting the Supabase Auth user; selected institutional/financial audit records are anonymised rather than removed.
- Added note revision history. When a saved note body changes, the previous body and source provenance are archived and the note version increments.
- Added static regression checks for account export/deletion, note revision archiving and course-grounded video generation.

Required migrations now include 0012 and 0013. These changes are committed to the development branch but have not been run against the live Supabase project. Account deletion is especially sensitive: verify every FK and storage bucket against the production schema, test with a disposable account, and confirm no orphaned storage remains before enabling it for real users. Typecheck, build and live integration acceptance are still outstanding.
