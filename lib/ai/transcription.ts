import 'server-only';
import { AIError } from './openrouter';
import { aiConfig } from './config';

const DEFAULT_STT_MODEL = 'openai/whisper-large-v3-turbo';

export async function transcribeAudio(
  bytes: Buffer,
  options: { filename: string; mimeType: string; signal?: AbortSignal },
) {
  const cfg = aiConfig();
  if (!cfg.apiKey) {
    throw new AIError('AI_NOT_CONFIGURED', 503, 'OpenRouter is not configured. Add OPENROUTER_API_KEY to enable lecture transcription.');
  }
  const model = process.env.STUDYMATE_STT_MODEL?.trim() || DEFAULT_STT_MODEL;
  if (!/^[\w.-]+\/[\w.-]+(?::[\w.-]+)?$/.test(model)) {
    throw new AIError('TRANSCRIPTION_CONFIG_INVALID', 503, 'STUDYMATE_STT_MODEL must be a valid OpenRouter transcription model ID.');
  }
  if (bytes.byteLength > 24 * 1024 * 1024) {
    throw new AIError('TRANSCRIPTION_FILE_TOO_LARGE', 413, 'This recording is too large for one transcription request. Keep it below 24 MB.');
  }

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)], { type: options.mimeType || 'application/octet-stream' }), options.filename);
  form.append('model', model);
  form.append('response_format', 'json');

  let response: Response;
  try {
    response = await fetch(`${cfg.baseURL}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      body: form,
      signal: options.signal,
      cache: 'no-store',
    });
  } catch {
    if (options.signal?.aborted) throw new AIError('TRANSCRIPTION_CANCELLED', 499, 'Transcription was cancelled.');
    throw new AIError('TRANSCRIPTION_PROVIDER_UNAVAILABLE', 502, 'OpenRouter could not be reached for lecture transcription.');
  }

  const raw = await response.text();
  let payload: { text?: string; error?: { message?: string } };
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new AIError('TRANSCRIPTION_INVALID_RESPONSE', 502, 'The transcription service returned an unreadable response.');
  }
  if (!response.ok) {
    const message = response.status === 402
      ? 'OpenRouter needs available credits to transcribe this recording.'
      : response.status === 404
        ? 'The configured speech-to-text model was not found. Check STUDYMATE_STT_MODEL.'
        : response.status === 413
          ? 'The recording exceeds the transcription provider file-size limit.'
          : response.status === 429
            ? 'The transcription service is busy or rate-limited. Please retry shortly.'
            : `OpenRouter transcription failed (HTTP ${response.status}).`;
    throw new AIError('TRANSCRIPTION_FAILED', response.status >= 500 ? 502 : 422, message);
  }

  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (text.length < 15) throw new AIError('TRANSCRIPTION_EMPTY', 422, 'No usable speech was detected in this recording.');
  return { text, model };
}
