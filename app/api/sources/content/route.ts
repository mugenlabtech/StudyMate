import {NextResponse} from 'next/server';
import {authenticatedDatabase} from '../../../../lib/ai/auth';
import {AIError,normalizeError} from '../../../../lib/ai/openrouter';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request:Request){
 try{
  const {db,user}=await authenticatedDatabase(request);
  const sourceId=new URL(request.url).searchParams.get('sourceId');
  if(!sourceId||!uuid.test(sourceId))throw new AIError('INVALID_INPUT',400,'A valid source ID is required');
  const {data:source,error:sourceError}=await db.from('sources')
   .select('id,owner_id,object_path,kind').eq('id',sourceId).eq('owner_id',user.id).single();
  if(sourceError||!source?.object_path)throw new AIError('SOURCE_NOT_FOUND',404,'This learning resource could not be found');
  const {data:file,error:fileError}=await db.storage.from('private-sources').download(source.object_path);
  if(fileError||!file)throw new AIError('SOURCE_DOWNLOAD_FAILED',502,'The learning resource could not be opened');
  const name=source.object_path.split('/').pop()||'learning-resource';
  const extension=name.split('.').pop()?.toLowerCase()||'';
  const knownTypes:Record<string,string>={pdf:'application/pdf',webm:'audio/webm',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',txt:'text/plain',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  const contentType=file.type||knownTypes[extension]||'application/octet-stream';
  return new Response(await file.arrayBuffer(),{status:200,headers:{
   'Content-Type':contentType,
   'Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(name)}`,
   'Cache-Control':'private, no-store, max-age=0',
   'X-Content-Type-Options':'nosniff',
   'Referrer-Policy':'no-referrer',
  }});
 }catch(error){const e=normalizeError(error);return NextResponse.json({error:e.code,message:e.message},{status:e.status});}
}
