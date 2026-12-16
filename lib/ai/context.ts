import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {AIError} from './openrouter';

export async function loadCourseContext(
  db: SupabaseClient,
  userId: string,
  courseId: string,
  topicId?: string,
  sourceIds?: string[],
) {
  const {data:course,error:courseError}=await db.from('courses')
    .select('id,code,title').eq('id',courseId).eq('owner_id',userId).single();
  if(courseError||!course)throw new AIError('COURSE_NOT_FOUND',404,'Course not found');

  let query=db.from('sources').select('id,kind,version,topic_id,processing_state')
    .eq('owner_id',userId).eq('course_id',courseId).eq('processing_state','completed');
  if(topicId)query=query.eq('topic_id',topicId);
  if(sourceIds!==undefined)query=sourceIds.length?query.in('id',sourceIds):query.eq('id','00000000-0000-0000-0000-000000000000');
  const {data:sources,error:sourceError}=await query.order('created_at',{ascending:false}).limit(15);
  if(sourceError)throw new AIError('SOURCE_RETRIEVAL_FAILED',503,'Could not load authorized processed sources');
  if(sourceIds?.length && sourceIds.some(id=>!sources?.some(s=>s.id===id))) {
    throw new AIError('SOURCE_NOT_FOUND',404,'One or more selected sources are not processed or are unavailable');
  }

  const {data:notes,error:notesError}=await db.from('notes')
    .select('id,body,source_id').eq('owner_id',userId).eq('course_id',courseId)
    .order('saved_at',{ascending:false}).limit(12);
  if(notesError)throw new AIError('NOTE_RETRIEVAL_FAILED',503,'Could not load saved course notes');

  // Retrieve a small, ordered window from each authorised source instead of
  // applying one global limit that lets a single large PDF crowd out every other file.
  const ids=(sources||[]).map(s=>s.id);
  const sourceChunks:Array<{id:string;source_id:string;content:string;page_number:number|null;start_ms:number|null}>=[];
  if(ids.length){
    const batches=await Promise.all(ids.map(sourceId=>db.from('source_chunks')
      .select('id,source_id,content,page_number,start_ms').eq('source_id',sourceId)
      .order('ordinal').limit(3)));
    if(batches.some(result=>result.error))throw new AIError('SOURCE_RETRIEVAL_FAILED',503,'Source retrieval failed');
    for(const batch of batches)sourceChunks.push(...(batch.data||[]));
  }

  // Saved notes are first-class learning material too. This includes typed notes
  // and the study notes produced from processed PDFs and lecture transcripts.
  const noteChunks=(notes||[])
    .filter(note=>typeof note.body==='string'&&note.body.trim().length>=20)
    .map(note=>({
      id:note.id,
      source_id:note.source_id||note.id,
      content:`Saved course note:\n${note.body.slice(0,6000)}`,
      page_number:null as number|null,
      start_ms:null as number|null,
    }));

  const combined=[...sourceChunks.slice(0,28),...noteChunks.slice(0,8)];
  return {course,chunks:combined};
}
