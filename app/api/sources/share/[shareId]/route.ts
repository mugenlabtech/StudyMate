import {NextResponse} from 'next/server';
import {authenticatedDatabase} from '../../../../../../lib/ai/auth';
import {AIError,normalizeError} from '../../../../../../lib/ai/openrouter';
export const runtime='nodejs';const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
export async function DELETE(request:Request,{params}:{params:Promise<{shareId:string}>}){try{const {db,user}=await authenticatedDatabase(request);const {shareId}=await params;if(!uuid.test(shareId))throw new AIError('INVALID_INPUT',400,'Invalid share');const {data,error}=await db.from('source_shares').update({revoked_at:new Date().toISOString()}).eq('id',shareId).eq('owner_id',user.id).select('id').single();if(error||!data)throw new AIError('SHARE_REVOKE_FAILED',503,'Could not revoke this share');return NextResponse.json({revoked:true});}catch(e){const x=normalizeError(e);return NextResponse.json({error:x.code,message:x.message},{status:x.status});}}
