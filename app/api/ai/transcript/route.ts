import { NextResponse } from 'next/server';
import { authenticatedDatabase } from '../../../../lib/ai/auth';
import { AIError, normalizeError } from '../../../../lib/ai/openrouter';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { db, user } = await authenticatedDatabase(request);
    const sourceId = new URL(request.url).searchParams.get('sourceId');
    if (!sourceId || !/^[0-9a-f-]{36}$/i.test(sourceId)) {
      throw new AIError('INVALID_INPUT', 400, 'Invalid recording ID.');
    }
    const { data, error } = await db.from('source_transcripts')
      .select('transcript,provider_model,created_at')
      .eq('source_id', sourceId).eq('owner_id', user.id).maybeSingle();
    if (error) throw new AIError('TRANSCRIPT_UNAVAILABLE', 503, 'Could not load the lecture transcript.');
    if (!data) throw new AIError('TRANSCRIPT_NOT_FOUND', 404, 'No transcript is available for this recording yet.');
    return NextResponse.json({ transcript: data.transcript, model: data.provider_model, createdAt: data.created_at });
  } catch (error) {
    const normalized = normalizeError(error);
    return NextResponse.json({ error: normalized.code, message: normalized.message }, { status: normalized.status });
  }
}
