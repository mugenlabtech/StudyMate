import {NextResponse} from 'next/server';
import {authenticatedDatabase} from '../../../../lib/ai/auth';
import {AIError,normalizeError} from '../../../../lib/ai/openrouter';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const noStore={'Cache-Control':'private, no-store, max-age=0'};
export async function GET(request:Request){
 try{
  const {db,user}=await authenticatedDatabase(request);
  const owned=async(table:string,column='owner_id')=>{const {data,error}=await db.from(table).select('*').eq(column,user.id);if(error)throw new AIError('EXPORT_INCOMPLETE',503,'Your export could not include all account records. Please retry later.');return data||[];};
  const [profile,courses,sources,notes,flashcards,assessments,tasks,groups,subscriptions,usage,conversations,messages,transcripts,attempts,mastery,videos,versions]=await Promise.all([
   db.from('profiles').select('*').eq('id',user.id).maybeSingle().then(r=>{if(r.error)throw r.error;return r.data}),
   owned('courses'),owned('sources'),owned('notes'),owned('flashcards'),owned('assessments'),owned('study_tasks'),owned('groups'),owned('subscriptions'),owned('ai_usage_events'),owned('ai_conversations'),owned('ai_messages'),owned('source_transcripts'),owned('assessment_attempts'),owned('topic_mastery'),owned('video_generation_jobs'),owned('note_versions')
  ]);
  const ids=sources.map((s:any)=>s.id);
  let chunks:any[]=[];
  if(ids.length){const {data,error}=await db.from('source_chunks').select('*').in('source_id',ids);if(error)throw new AIError('EXPORT_INCOMPLETE',503,'Your source excerpts could not be exported.');chunks=data||[];}
  const payload={format:'studymate-account-export-v1',exportedAt:new Date().toISOString(),account:{id:user.id,email:user.email||null,createdAt:user.created_at},profile,courses,sources,sourceChunks:chunks,notes,noteVersions:versions,flashcards,assessments,assessmentAttempts:attempts,topicMastery:mastery,studyTasks:tasks,groups,subscriptions,aiUsageEvents:usage,aiConversations:conversations,aiMessages:messages,sourceTranscripts:transcripts,videoGenerationJobs:videos};
  return new Response(JSON.stringify(payload,null,2),{status:200,headers:{...noStore,'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="studymate-account-export.json"'}});
 }catch(error){const e=normalizeError(error);return NextResponse.json({error:e.code,message:e.message},{status:e.status,headers:noStore});}
}
