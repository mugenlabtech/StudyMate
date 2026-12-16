import 'server-only';
import { AIError } from './openrouter';
import { aiConfig } from './config';
export type VideoJob = { id:string; status:string; polling_url?:string; unsigned_urls?:string[]; error?:{message?:string}|string };
function cfg(){const c=aiConfig();if(!c.apiKey)throw new AIError('AI_NOT_CONFIGURED',503,'OpenRouter API key is not configured.');return {...c,model:process.env.OPENROUTER_VIDEO_MODEL?.trim()||'x-ai/grok-imagine-video-1.5-lite'};}
async function call<T>(path:string,init?:RequestInit):Promise<T>{const c=cfg();const r=await fetch(c.baseURL+path,{...init,headers:{Authorization:'Bearer '+c.apiKey,...(init?.body?{'Content-Type':'application/json'}:{}),'HTTP-Referer':'https://studymate.cloud','X-OpenRouter-Title':'StudyMate',...init?.headers},cache:'no-store',signal:init?.signal});if(!r.ok){const s=r.status;throw new AIError(s===402?'AI_PAYMENT_REQUIRED':s===429?'AI_RATE_LIMIT':s===401?'AI_INVALID_KEY':'VIDEO_PROVIDER_ERROR',s,'OpenRouter video request failed (HTTP '+s+').');}return r.json() as Promise<T>;}
export function studyVideoModel(){return cfg().model;}
export function submitStudyVideo(prompt:string,signal?:AbortSignal){const c=cfg();return call<VideoJob>('/videos',{method:'POST',body:JSON.stringify({model:c.model,prompt,duration:5,resolution:'480p',aspect_ratio:'16:9',generate_audio:true}),signal});}
export function getStudyVideo(id:string,signal?:AbortSignal){return call<VideoJob>('/videos/'+encodeURIComponent(id),{method:'GET',signal});}
export async function downloadStudyVideo(job:VideoJob,signal?:AbortSignal){const c=cfg();const url=job.unsigned_urls?.[0]||c.baseURL+'/videos/'+encodeURIComponent(job.id)+'/content';const r=await fetch(url,{headers:{Authorization:'Bearer '+c.apiKey},cache:'no-store',signal});if(!r.ok)throw new AIError('VIDEO_DOWNLOAD_FAILED',502,'The generated video could not be downloaded from OpenRouter.');return Buffer.from(await r.arrayBuffer());}
