import { NextRequest } from "next/server";
import { authenticatedProxy } from "@/lib/server/authenticatedProxy";
import { NextResponse } from "next/server";
import {friendIdPattern} from '@/lib/friendsContracts';
export async function GET(request: NextRequest, context: { params: Promise<{path:string[]}> }) {
  const path=(await context.params).path.join('/');
  if(path==='event-week'||path.startsWith('event-week/')){
    if(path!=='event-week/current')return NextResponse.json({success:false,error:'Not found.'},{status:404,headers:{'Cache-Control':'no-store'}});
    if(request.nextUrl.searchParams.size)return NextResponse.json({success:false,error:'Invalid weekly event query.'},{status:400,headers:{'Cache-Control':'no-store'}});
  }
  if(path==='explore'||path.startsWith('explore/')){
    const q=request.nextUrl.searchParams,values=q.getAll('cursor');
    if(!['explore/cards','explore/status'].includes(path))return NextResponse.json({success:false,error:'Not found.'},{status:404});
    if((path==='explore/status'&&q.size>0)||(path==='explore/cards'&&([...q.keys()].some(k=>k!=='cursor'&&k!=='restore')||q.getAll('restore').length>1||(q.has('restore')&&q.get('restore')!=='1')||values.length>1||(values.length===1&&(!/^\d+$/.test(values[0])||!Number.isSafeInteger(Number(values[0])))))))return NextResponse.json({success:false,error:'Invalid Explore query.'},{status:400});
  }
  return authenticatedProxy(request,path,'GET');
}

async function mutate(request: NextRequest, context: {params: Promise<{path: string[]}>}, method: "POST" | "PATCH" | "DELETE") {
  const path = (await context.params).path.join("/");
  const allowed = path === "users/me" ? method === "PATCH" || method === "DELETE" : (method === "POST" && (["users/me/unpause", "auth/change-password"].includes(path) || /^users\/me\/photos\/[123]\/upload-url$/.test(path))) || (method === "PATCH" && /^users\/me\/photos\/[123]$/.test(path));
  const friendsAllowed=method==='POST'&&(path==='friend-matches'||new RegExp(`^friend-matches/${friendIdPattern}/(accept|reject|unmatch|block|report)$`,'i').test(path));
  const exploreAllowed=method==='POST'&&new RegExp(`^explore/candidates/${friendIdPattern}/(opened|report)$`,'i').test(path);
  const eventAllowed=method==='POST'&&path==='event-week/answers';
  if (!allowed&&!friendsAllowed&&!exploreAllowed&&!eventAllowed) return NextResponse.json({success: false, error: "Method not allowed."}, {status: 405, headers: {"Cache-Control": "no-store"}});
  return authenticatedProxy(request, path, method);
}
export async function POST(request: NextRequest, context: {params: Promise<{path: string[]}>}) {return mutate(request, context, "POST");}
export async function PATCH(request: NextRequest, context: {params: Promise<{path: string[]}>}) {return mutate(request, context, "PATCH");}
export async function DELETE(request: NextRequest, context: {params: Promise<{path: string[]}>}) {return mutate(request, context, "DELETE");}
