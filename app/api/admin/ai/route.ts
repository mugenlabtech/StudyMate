import {NextResponse} from 'next/server';
import {adminContext,adminFailure} from '../../../../lib/admin/server';
export const runtime='nodejs';
export async function GET(request:Request){
 try{
  const {admin}=await adminContext(request);
  const {data,error}=await admin.from('ai_usage_events').select('id,owner_id,course_id,feature,model,status,prompt_tokens,completion_tokens,duration_ms,error_code,created_at').order('created_at',{ascending:false}).limit(1000);
  if(error)throw error;
  const events=data||[];
  const sum=(key:'prompt_tokens'|'completion_tokens')=>events.reduce((n,row)=>n+Number(row[key]||0),0);
  const successful=events.filter(x=>x.status==='success');
  const failed=events.filter(x=>x.status==='failed');
  const byModel=Object.entries(events.reduce<Record<string,number>>((a,x)=>{a[x.model]=(a[x.model]||0)+1;return a;},{})).map(([model,requests])=>({model,requests})).sort((a,b)=>b.requests-a.requests);
  const byFeature=Object.entries(events.reduce<Record<string,number>>((a,x)=>{a[x.feature]=(a[x.feature]||0)+1;return a;},{})).map(([feature,requests])=>({feature,requests})).sort((a,b)=>b.requests-a.requests);
  return NextResponse.json({summary:{requests:events.length,successful:successful.length,failed:failed.length,promptTokens:sum('prompt_tokens'),completionTokens:sum('completion_tokens'),totalTokens:sum('prompt_tokens')+sum('completion_tokens'),averageDurationMs:successful.length?Math.round(successful.reduce((n,x)=>n+Number(x.duration_ms||0),0)/successful.length):0},byModel,byFeature,recent:events.slice(0,30),note:'Usage data is limited to the latest 1,000 recorded operations. Provider pricing is not estimated because model-specific rates have not been configured.'},{headers:{'Cache-Control':'no-store'}});
 }catch(error){return adminFailure(error);}
}
