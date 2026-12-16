import {NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {authenticatedDatabase} from '../../../../lib/ai/auth';
import {AIError,normalizeError} from '../../../../lib/ai/openrouter';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function admin(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new AIError('STORAGE_NOT_CONFIGURED',503,'Secure file access is not configured');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});}
export async function GET(request:Request){
 try{
  const {db,user}=await authenticatedDatabase(request);
  const sourceId=new URL(request.url).searchParams.get('sourceId');
  if(!sourceId||!uuid.test(sourceId))throw new AIError('INVALID_INPUT',400,'A valid source ID is required');
  const service=admin();
  const {data:source,error:sourceError}=await service.from('sources').select('id,owner_id,object_path,kind').eq('id',sourceId).maybeSingle();
  if(sourceError||!source?.object_path)throw new AIError('SOURCE_NOT_FOUND',404,'This learning resource could not be found');
  let allowed=source.owner_id===user.id;
  if(!allowed){
   const {data:grants,error:grantError}=await service.from('resource_grants').select('group_id').eq('source_id',sourceId).is('revoked_at',null);
   if(grantError)throw new AIError('SHARE_CHECK_FAILED',503,'Could not verify sharing permissions');
   const groupIds=(grants||[]).map(x=>x.group_id);
   if(groupIds.length){const {data:member,error:memberError}=await service.from('group_members').select('group_id').eq('user_id',user.id).in('group_id',groupIds).limit(1);if(memberError)throw new AIError('SHARE_CHECK_FAILED',503,'Could not verify group membership');allowed=!!member?.length;}
  }
  if(!allowed)throw new AIError('SOURCE_NOT_FOUND',404,'This learning resource is not shared with your account');
  const {data:file,error:fileError}=await service.storage.from('private-sources').download(source.object_path);
  if(fileError||!file)throw new AIError('SOURCE_DOWNLOAD_FAILED',502,'The learning resource could not be opened');
  const name=source.object_path.split('/').pop()||'learning-resource';const ext=name.split('.').pop()?.toLowerCase()||'';
  const types:Record<string,string>={pdf:'application/pdf',webm:'audio/webm',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',txt:'text/plain',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  return new Response(await file.arrayBuffer(),{status:200,headers:{'Content-Type':file.type||types[ext]||'application/octet-stream','Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(name)}`,'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
 }catch(error){const e=normalizeError(error);return NextResponse.json({error:e.code,message:e.message},{status:e.status});}
}
