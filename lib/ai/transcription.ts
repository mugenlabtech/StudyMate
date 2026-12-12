import 'server-only';
import { AIError } from './openrouter';

export async function transcribeAudio(
  bytes: Buffer,
  options: { filename: string; mimeType: string; signal?: AbortSignal },
) {
  const apiKey = process.env.STUDYMATE_STT_API_KEY;
  const baseURL = (process.env.STUDYMATE_STT_BASE_URL || '').replace(/\/+$/, '');
  const model = process.env.STUDYMATE_STT_MODEL || '';
  if (!apiKey || !baseURL || !model) {
    throw new AIError(
      'TRANSCRIPTION_NOT_CONFIGURED',
      503,
      'Lecture transcription is not configured yet. Add the speech-to-text provider settings to enable audio analysis.',
    );
  }
  if (!/^https:\/\/[^/]+(?:\/.*)?$/.test(baseURL)) {
    throw new AIError('TRANSCRIPTION_CONFIG_INVALID', 503, 'The transcription endpoint must use HTTPS.');
  }
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)], { type: options.mimeType || 'application/octet-stream' }), options.filename);
  form.append('model', model);
  form.append('response_format', 'json');

  let response: Response;
  try {
    response = await fetch(`${baseURL}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: options.signal,
      cache: 'no-store',
    });
  } catch (error) {
    if (options.signal?.aborted) throw new AIError('TRANSCRIPTION_CANCELLED', 499, 'Transcription was cancelled.');
    throw new AIError('TRANSCRIPTION_PROVIDER_UNAVAILABLE', 502, 'The transcription provider could not be reached.');
  }
  const raw = await response.text();
  let payload: { text?: string; error?: { message?: string } };
  try { payload = JSON.parse(raw); } catch {
    throw new AIError('TRANSCRIPTION_INVALID_RESPONSE', 502, 'The transcription provider returned an unreadable response.');
  }
  if (!response.ok) {
    throw new AIError('TRANSCRIPTION_FAILED', response.status >= 500 ? 502 : 422, 'The speech-to-text provider could not transcribe this recording.');
  }
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (text.length < 15) throw new AIError('TRANSCRIPTION_EMPTY', 422, 'No usable speech was detected in this recording.');
  return { text, model };
}
