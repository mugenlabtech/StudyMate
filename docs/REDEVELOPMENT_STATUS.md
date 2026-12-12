# StudyMate redevelopment — foundation branch

Target branch: `redevelopment/studymate-foundation`
Base: `main`
This work is intentionally isolated; do not merge or push it to `main` until reviewed.

## Implemented in this milestone

- Replaced the two raw JSON `<pre>` output surfaces in the student Studio with a structured content renderer for generated notes, summaries, explanations, flashcards, CBT questions, concept nodes, study sessions, narration segments and storyboard scenes.
- Added responsive document styling and viewport-containment rules intended to prevent long generated content from expanding the mobile layout.
- Added a persistent academic-profile completion prompt. It reads the user's profile row and displays only when `onboarding_completed_at` is empty. Saving writes the institution, faculty, department, level, semester and completion timestamp to the existing profile row. It does not create a new account.
- Added migration `0006_academic_onboarding_and_offerings.sql` to link profiles to the administrative academic directory and establish course offerings and student course selections with RLS policies.
- Added an admin AI usage endpoint backed by the existing `ai_usage_events` table, and replaced the disconnected AI Intelligence placeholder with request, success/failure, token, model and feature usage views.
- Extended the admin user API and detail view to include academic profile information where available.
- Kept Expenses and Payments modules and their existing routes/navigation intact. Their visual and workflow redesign remains outstanding.

## Required deployment steps

1. Review and apply `supabase/migrations/0006_academic_onboarding_and_offerings.sql` after migrations 0001, 0003 and 0005.
2. Confirm the production academic catalogue contains active institutions, faculties and departments. The profile prompt reads from these catalogue tables.
3. Run the project's install, lint, typecheck and build commands in the deployment environment.
4. Test onboarding with (a) a new verified account, (b) an existing account with no completed academic profile, and (c) an account whose `onboarding_completed_at` is already populated.
5. Verify AI usage views against known rows in `ai_usage_events`. The dashboard deliberately does not estimate spend because model-specific pricing is not configured.

## Not yet implemented / release blockers

- Student course selection from `academic_course_offerings` and automatic creation/linking of course workspaces.
- Registration-time profile capture before first authenticated entry. Current implementation prompts immediately after the first authenticated session, including newly registered users after verification.
- Institution alias matching and institution-submission approval workflow.
- Complete recording transcription, durable background processing and generated-note persistence.
- End-to-end AI tutor, personalised quiz generation, CBT attempts, adaptive mastery calculation and intelligent planner.
- True audio generation/playback and rendered interactive diagrams/video.
- Full user-directory search/pagination improvements and complete admin profile actions.
- Expenses and Payments redesign; existing modules remain present and are not removed.
- Question Review workflow and lecturer portal.
- Automated unit, integration, end-to-end, accessibility and Android device tests.

A feature must not be described as complete until its end-to-end acceptance scenario has passed. This milestone has been committed through the GitHub integration; a local package build/test run has not yet been performed in this environment.

## 2026-12-12 — Academic catalogue integration milestone

Implemented on `redevelopment/studymate-foundation`:

- Student course catalogue API now reads the signed-in student's saved institution, department, level, semester and optional academic session.
- The catalogue returns only active offerings linked to approved courses for that academic context, and supports search by course code or title.
- Added a student enrolment endpoint. It validates the offering against the student's academic profile, records the enrolment, and creates the existing student-owned `courses` workspace row so notes, sources, tasks and assessments continue to use their established course foreign keys.
- Replaced the Courses page's default manual-course-first workflow with available catalogue offerings and an explicit “Add to my courses” action. Existing student course workspaces remain visible and intact.
- Admin course creation now creates the corresponding student-facing offering when a course has an approved status, department and level.
- Added migration `0007_catalogue_course_workspace.sql` to link student workspace courses to canonical catalogue courses and prevent duplicate course enrolments/offerings.

Deployment: apply migrations `0006_academic_onboarding_and_offerings.sql` and `0007_catalogue_course_workspace.sql` after the earlier migrations. Admins must create approved courses with a department and level before those courses appear for students.

Verification status: source changes committed to the development branch. A local install, TypeScript check, production build and live Supabase/RLS integration test have not been run in this environment. Do not treat the feature as production-verified until those checks pass.

## 2026-12-12 — Lecture transcription pipeline added

- Audio recordings are now accepted by the existing source-processing endpoint alongside TXT, PDF and DOCX.
- Added OpenRouter-native speech-to-text using the existing `OPENROUTER_API_KEY` and `/audio/transcriptions` endpoint. The default transcription model is `openai/whisper-large-v3-turbo`; `STUDYMATE_STT_MODEL` can override it.
- Uploaded/recorded audio now triggers transcription and then uses the configured StudyMate OpenRouter model to generate study notes from the transcript.
- Original transcripts are persisted separately in `source_transcripts`, while transcript chunks are indexed in the existing source-chunk store for course-grounded AI tools.
- Studio Library now offers a “Transcribe & analyse” action and a “View transcript” action for completed audio recordings.
- Added migration `0008_source_transcripts.sql`.

Deployment: apply migration 0008. Lecture transcription uses the existing OpenRouter key; no second provider URL or API key is required. Ensure the OpenRouter account has transcription credits and that the selected transcription model is available. The default is `openai/whisper-large-v3-turbo`.

Verification: implementation is committed, but provider credentials, a real audio file, database migrations, TypeScript compilation and end-to-end processing have not been tested in this environment.

## 2026-12-12 — Interactive practice and first adaptive mastery loop

- Added a server-side CBT generation endpoint using the existing structured `cbt` AI feature and the student's selected course.
- Generated questions and answer keys are persisted server-side; correct answers are not returned to the browser before submission.
- Added a submission endpoint that grades the saved attempt on the server, stores the result and returns a question-by-question review with explanations.
- Added topic-level mastery tracking. Each submitted answer updates attempts, correct counts, a rolling accuracy score and a next-review date. Incorrect answers are scheduled sooner; consistently correct topics receive longer review intervals.
- Replaced the Practice placeholder with a working quiz flow: choose a course and question count, answer MCQs, submit, see the score and review explanations, then identify topics to revisit.
- Added migration `0009_adaptive_assessment.sql`.

Deployment: apply migrations 0006 through 0009 in sequence. The CBT endpoints require the existing `SUPABASE_SERVICE_ROLE_KEY` server-side setting. The AI quota and provider configuration must also be active.

Verification: code is committed to the development branch. The application has not been installed or compiled locally, and no live Supabase, RLS, AI-provider or Android browser acceptance tests have been executed. The new practice flow must be treated as implementation-complete but unverified until those checks pass.

## Verification automation

Added `.github/workflows/verify.yml` to run `npm ci`, `npm run typecheck` and `npm run build` on pushes to the main and redevelopment branches and on pull requests into main. The GitHub Actions run has not yet been confirmed; no successful build or typecheck is claimed.

## 2026-12-12 — Document intelligence phase

- Added multimodal message support to the existing OpenRouter gateway so vision-capable models can receive uploaded image data without exposing provider keys to the browser.
- Added image OCR for JPG, PNG and WebP resources. OCR uses `STUDYMATE_OCR_MODEL`, which must name a vision-capable model already included in `OPENROUTER_MODEL` or `OPENROUTER_FALLBACK_MODELS`.
- Image uploads now automatically enter the same resource-processing path as supported documents and lecture recordings; the Studio Library also exposes an explicit retry/analyse action for image sources.
- Increased analyzed source text capacity to 45,000 characters, indexed all analyzed chunks within that limit, and added a visible note when the source is longer and the generated notes cover only its beginning.
- Scanned/image-only PDFs are still not OCR processed. The current PDF parser extracts selectable text only; page rendering and per-page OCR are a separate remaining implementation.
- PPTX files can be uploaded but are not yet processed by the document-analysis endpoint. This remains a known gap; the UI must not imply that they have been analysed.

Configuration: set `STUDYMATE_OCR_MODEL` to a vision-capable model already permitted by the existing OpenRouter model allow-list. No default model is assumed. Apply no new database migration for image OCR; image text is stored in the existing source chunks and generated note records.

Verification: GitHub Actions caught and helped correct malformed OCR-route formatting and an incorrect CBT route import. A fresh TypeScript/build run is in progress after those corrections; do not regard this phase as verified until the latest run succeeds.


## 2026-12-12 — Connected learning resources and Studio repair

- Lecture transcription now calls OpenRouter's dedicated speech-to-text endpoint with the existing server-side OpenRouter key. It defaults to `openai/whisper-large-v3-turbo`; an optional `STUDYMATE_STT_MODEL` override is supported. This removes the previous requirement for a separate STT provider URL and API key.
- Increased the stored source size ceiling from 8 MB to 24 MB, aligned with the transcription upload ceiling.
- The AI course-context loader now includes saved course notes (typed and AI-generated) as well as indexed chunks from completed source uploads. It excludes unprocessed/failed uploads from grounding.
- CBT generation, concept maps, revision content and storyboard drafting now require actual course material in the shared context. Typed notes can satisfy this requirement; processed PDFs and lecture transcripts are also included.
- Course Notes now lists every note for the selected course rather than only the first one. Editing a note updates that specific record; creating a new note no longer overwrites the first note. Notes can be printed or saved as PDF through the browser print dialog.
- Profile completion is now determined by the actual academic fields rather than the onboarding timestamp alone. Added a Profile control in the workspace header so students can reopen and edit their academic details.
- Animated lessons now show an explicit video-player placeholder and disclose that video generation is not connected. A text storyboard is no longer presented as a generated video.

Remaining limitations:
- Long lecture recordings are still processed in a single transcription request. Very long files may exceed the provider/function time limit; resumable chunked background transcription is a separate required phase.
- Scanned/image-only PDFs remain unsupported; selectable-text PDFs are supported. Per-page rendering and OCR are still needed.
- PowerPoint files can be uploaded but are not yet extracted into course context.
- Video generation and stored playable video output are not implemented. The player is a placeholder, not a working generated-video feature.
- Browser print-to-PDF uses the browser's print dialog; a dedicated server-generated PDF export is not yet implemented.
- These changes require GitHub Actions verification and live acceptance tests with the user's OpenRouter account, Supabase migrations and actual lecture recordings. Passing CI alone does not prove transcription provider access or live database behaviour.
