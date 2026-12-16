# StudyMate
### Your Smart Study Partner

StudyMate is a mobile-first, AI-powered academic learning platform designed to help university students organise their coursework, understand difficult concepts, work with their own learning materials, and prepare more effectively for assessments. It connects learning tools to a student's institution, faculty, department, level and courses rather than treating every study request as a generic chatbot conversation.

The project is being developed by **Mugen Lab** for the **Calabar Build with AI Hackathon 2026**.

## The problem

University students often work with scattered lecture notes, PDFs, recordings, textbooks and past questions. Finding the right material, turning it into useful revision resources, and getting explanations that relate to a particular course can take significant time. StudyMate brings these workflows into one study environment and uses AI to help students work with academic content.

## What StudyMate does

- Provides an academic workspace connected to a student's institution and course context.
- Helps students work with learning materials and generate structured AI-assisted study content.
- Brings document, lecture and visual-learning workflows into a single platform.
- Includes academic administration tools for managing institutions, faculties, departments, courses and learning resources.

## Technology

- **Next.js 15, React 19 and TypeScript** — application framework and interface.
- **Supabase** — authentication, PostgreSQL database, row-level security and private file storage.
- **OpenRouter** — server-side model gateway for AI features.
- **Paystack** — payment integration configuration.
- **Vercel** — deployment platform.
- **PDF/DOCX processing** — PDF parsing and DOCX text extraction libraries.

## Features delivered and advanced during the hackathon sprint

The following describes the implementation represented in the repository. A configured integration or interface is not necessarily proof that every production workflow is complete.

### Academic personalisation
- Persistent student academic profile and onboarding.
- Institution, faculty, department, level, semester and academic-session context.
- Academic directory relationships and course-offering data.
- Student course enrolment relationships.

### AI learning experience
- Structured AI response rendering for readable academic content.
- Server-side OpenRouter integration with configurable model and fallback settings.
- AI request limits and timeout configuration.
- Course-aware learning workflows and support for working with study materials.

### Lecture and document workflows
- Lecture Studio workflow and transcription model configuration.
- Optional vision-model configuration for OCR of uploaded JPG, PNG and WebP lecture images.
- PDF and DOCX processing dependencies for document-based learning workflows.
- Saved learning material and private-source storage foundations.

### Visual learning and educational video
- Visual Learning connected to the AI video studio.
- AI video lesson interface.
- OpenRouter-based educational video generation configuration, with Google Veo 3.1 as the documented default video model.
- Video lesson flow updated to remove a storyboard-only action.

### Administration
- Protected administration area and server-side admin access checks.
- Academic institution, faculty, department, course and question management foundations.
- Past-paper upload and approval workflow foundations.
- Admin audit log and AI usage monitoring foundations.
- Expenses and payments administration views.

### Feature maturity and limitations
Some capabilities depend on external model availability, environment configuration, database migrations or further end-to-end integration. In particular, OCR requires a compatible vision model to be configured; lecture transcription requires a working speech-to-text model and valid provider access; video generation depends on the configured video model and its availability. Payment records require verified payment-webhook processing. Do not interpret a UI screen or environment-variable entry alone as confirmation that a complete production workflow is operational.

Adaptive learning, comprehensive personalised quiz/CBT generation, an intelligent study planner, complete past-question retrieval/RAG, and full financial reconciliation remain areas for continued development unless separately verified in the deployed environment.

## Run locally

### Prerequisites
- Node.js (LTS recommended) and npm.
- A Supabase project.
- An OpenRouter API key for AI features.
- Paystack keys if testing payment-related functionality.

### 1. Clone the repository

```bash
git clone https://github.com/mugenlabtech/StudyMate.git
cd StudyMate
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and provide the values for the services you intend to use.

Core variables:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only privileged Supabase key; never expose it to the browser |
| `OPENROUTER_API_KEY` | Server-side OpenRouter API key |
| `OPENROUTER_MODEL` | Primary AI model; example default in `.env.example` is `openrouter/free` |
| `OPENROUTER_BASE_URL` | OpenRouter API base URL |
| `OPENROUTER_FALLBACK_MODELS` | Optional comma-separated fallback models |
| `STUDYMATE_STT_MODEL` | Speech-to-text model; documented default is `openai/whisper-large-v3-turbo` |
| `STUDYMATE_OCR_MODEL` | Optional vision model for supported image OCR |
| `OPENROUTER_VIDEO_MODEL` | Video generation model; documented default is `google/veo-3.1` |
| `PAYSTACK_SECRET_KEY` | Server-side Paystack key |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` / `PAYSTACK_PUBLIC_KEY` | Use the public-key variable expected by the relevant payment component |

The repository's `.env.example` is the authoritative list of supported variables. Some features also use optional configuration such as `AI_TIMEOUT_MS`, `AI_DAILY_REQUEST_LIMIT`, `WORKER_QUEUE_URL` and `AI_PROVIDER_API_KEY`. Never commit real credentials or expose service-role or secret keys through `NEXT_PUBLIC_` variables.

### 4. Apply database migrations

In the Supabase SQL Editor, apply the migrations in order, including:

1. `supabase/migrations/0005_admin_academic.sql`
2. `supabase/migrations/0006_academic_onboarding_and_offerings.sql`

Also apply any earlier migrations in the repository that your database has not yet received. Review migration contents and existing policies before reapplying them.

For the admin area, configure `STUDYMATE_ADMIN_EMAILS` with the verified email addresses authorised to administer the project. Keep all privileged keys server-side.

### 5. Start the development server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

### 6. Build and check

```bash
npm run typecheck
npm test
npm run build
```

The optional OpenRouter smoke test is:

```bash
npm run test:openrouter
```

It requires valid provider configuration and may consume provider credits or be subject to model availability.

## AI tools used

### AI used within StudyMate
- **OpenRouter** is the model-routing/API layer used by the application.
- The default text model is configurable through `OPENROUTER_MODEL`; the example configuration uses `openrouter/free`. The actual model depends on the deployment environment.
- **OpenAI Whisper Large V3 Turbo** is the documented default speech-to-text model setting.
- **Google Veo 3.1** is the documented default educational-video model setting through OpenRouter.
- OCR uses an optional configurable vision model; the exact model is selected through environment configuration.

These are configuration defaults, not a guarantee that every provider/model is enabled or available on every deployment.

### AI-assisted development
- **ChatGPT** — development planning, implementation support, debugging and documentation.
- **OpenRouter** — integration layer used to connect StudyMate's runtime AI capabilities to supported models.

## Team

**Team name:** Mugen Lab

**Project lead:** Kevin Iseh-Ntah

Additional team-member names and roles should be added here by the team before final submission; they are not listed without confirmation.

## Security and responsible use

- Keep API keys and the Supabase service-role key on the server.
- Use Supabase row-level security and server-side authorisation for protected data and admin operations.
- Do not upload or distribute learning materials unless you have the right to use them.
- AI-generated explanations and study resources should be checked against course materials and authoritative references.

## Current status

StudyMate is an actively developed hackathon project. The repository includes the application foundation, academic personalisation, AI integrations, administration foundations and the educational video workflow described above. Feature completeness depends on provider credentials, database setup, model availability and end-to-end verification in the target deployment.

## Links

- Repository: https://github.com/mugenlabtech/StudyMate
- Live application: https://studymate.cloud

---

Built by **Mugen Lab**.
