import {NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {authenticatedDatabase} from '../../../../lib/ai/auth';
import {AIError,normalizeError} from '../../../../lib/ai/openrouter';
export const runtime='nodejs';
export const maxDuration=60;
function adminClient(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new AIError('ACCOUNT_DELETE_UNAVAILABLE',503,'Account deletion is not configured.');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});}
async function removeFolder(admin:ReturnType<typeof adminClient>,bucket:string,prefix:string):Promise<void>{
 const {data,error}=await admin.storage.from(bucket).list(prefix,{limit:1000});
 if(error)throw new AIError('ACCOUNT_FILES_CLEANUP_FAILED',503,'Account files could not be safely removed. No account deletion was performed.');
 for(const item of data||[]){const path=prefix+'/'+item.name;if(item.id===null){await removeFolder(admin,bucket,path);}else{const {error:removeError}=await admin.storage.from(bucket).remove([path]);if(removeError)throw new AIError('ACCOUNT_FILES_CLEANUP_FAILED',503,'Account files could not be safely removed. No account deletion was performed.');}}
}
export async function POST(request:Request){
 try{
  const {user}=await authenticatedDatabase(request);
  const body=await request.json() as {confirmation?:string};
  if(!user.email||body.confirmation?.trim().toLowerCase()!==user.email.toLowerCase())throw new AIError('CONFIRMATION_REQUIRED',400,'Enter your account email exactly to confirm permanent deletion.');
  const admin=adminClient();
  // Clean private objects first. If any cleanup fails, retain the account so the
  // user can still access their data and retry rather than leaving orphaned files.
  for(const bucket of ['private-sources','generated-videos'])await removeFolder(admin,bucket,user.id);
  // Delete user-owned rows with non-cascading foreign keys before deleting auth.users.
  const nullify:[string,string][]=[['admin_audit_logs','actor_id'],['admin_payments','user_id'],['academic_papers','uploaded_by'],['audit_events','actor_id']];
  for(const [table,column] of nullify){const {error}=await admin.from(table).update({[column]:null}).eq(column,user.id);if(error&&error.code!=='42P01')throw new AIError('ACCOUNT_DELETE_BLOCKED',503,'Retained institutional records could not be anonymised safely.');}
  const deletes:[string,string][]=[['group_members','user_id'],['resource_grants','owner_id'],['video_generation_jobs','owner_id'],['note_versions','owner_id'],['source_transcripts','owner_id'],['notes','owner_id'],['sources','owner_id'],['assessment_attempts','owner_id'],['topic_mastery','owner_id'],['assessments','owner_id'],['flashcards','owner_id'],['study_tasks','owner_id'],['ai_messages','owner_id'],['ai_conversations','owner_id'],['usage_events','owner_id'],['jobs','owner_id'],['ai_usage_events','owner_id'],['student_academic_courses','student_id'],['groups','owner_id'],['subscriptions','owner_id'],['courses','owner_id'],['profiles','id']];
  for(const [table,column] of deletes){const {error}=await admin.from(table).delete().eq(column,user.id);if(error&&error.code!=='42P01')throw new AIError('ACCOUNT_DELETE_BLOCKED',503,'Some account records could not be removed safely. Contact support before trying again.');}
  const {error}=await admin.auth.admin.deleteUser(user.id);
  if(error)throw new AIError('ACCOUNT_DELETE_BLOCKED',503,'Your records were cleaned, but the sign-in account could not be removed. Contact support to complete deletion.');
  return NextResponse.json({deleted:true},{headers:{'Cache-Control':'no-store'}});
 }catch(error){const e=normalizeError(error);return NextResponse.json({error:e.code,message:e.message},{status:e.status,headers:{'Cache-Control':'no-store'}});}
}
