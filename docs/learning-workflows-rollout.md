# StudyMate learning workflows rollout

All changes in this branch are additive. Apply the SQL migrations before deploying the new routes; the existing application can continue to run without the new tables, but the corresponding new features will return a clear configuration error until migrations are applied.

## Database migrations

Apply these migrations in order using the Supabase SQL editor or your normal migration pipeline:

- `0014_learning_workflows.sql`: saved flashcard decks, spaced-repetition fields, reminder metadata, revocable resource grants and study-plan sessions.
- `0015_audio_and_adaptive_learning.sql`: saved generated audio lessons and recency-weighted topic mastery.
- `0016_shared_resource_read.sql`: read-only group access to explicitly shared source records, chunks and private source files.
- `0017_source_processing_recovery.sql`: processing leases used to recover interrupted lecture/document analysis.

The earlier migrations (0001–0013) must already have been applied. Do not apply these files out of order.

## Server environment

Keep all secrets server-side:

- `OPENROUTER_API_KEY`: required for AI, transcription, speech and video generation.
- `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`: required for private generated-media storage and privileged conversation/share writes.
- `STUDYMATE_OCR_MODEL`: optional but required for OCR of image uploads and scanned PDFs. Choose a PDF/vision-capable model available through OpenRouter and include it in `OPENROUTER_FALLBACK_MODELS` so StudyMate's server model allowlist accepts it.
- `STUDYMATE_STT_MODEL`: optional; defaults to `openai/whisper-large-v3-turbo`.
- `STUDYMATE_TTS_MODEL`: optional; defaults to `mistralai/voxtral-mini-tts-2603`.
- `STUDYMATE_TTS_VOICE`: optional; defaults to `en_paul_neutral` for the default Mistral TTS model.
- `OPENROUTER_VIDEO_MODEL`: optional; defaults to `google/veo-3.1`.

Speech and video generation consume OpenRouter credits. The app checks provider responses before saving audio/video and surfaces provider or storage failures to the user.

## Notification behaviour

StudyMate stores reminder timestamps and uses the browser Notification API. Reminders can fire while the app is open; pending reminders are re-scheduled when the user reopens StudyMate and has granted notification permission. Reliable delivery while the browser is fully closed requires a configured Web Push/VAPID service worker backend and is not claimed by this implementation.

## Verification boundary

GitHub Actions runs automated tests, TypeScript checking and a production build. A successful build does not prove that external OpenRouter models, Supabase credentials, storage policies or real-device notifications are configured. Complete one authenticated end-to-end test for each provider-backed workflow after migrations and environment variables are deployed.
