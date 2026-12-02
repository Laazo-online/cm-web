import { NextRequest } from "next/server";
import { authenticatedProxy } from "@/lib/server/authenticatedProxy";
import { NextResponse } from "next/server";
import {friendIdPattern} from '@/lib/friendsContracts';
export async function GET(request: NextRequest, context: { params: Promise<{path:string[]}> }) { return authenticatedProxy(request, (await context.params).path.join("/"), "GET"); }

async function mutate(request: NextRequest, context: {params: Promise<{path: string[]}>}, method: "POST" | "PATCH" | "DELETE") {
  const path = (await context.params).path.join("/");
  const allowed = path === "users/me" ? method === "PATCH" || method === "DELETE" : (method === "POST" && (["users/me/unpause", "auth/change-password"].includes(path) || /^users\/me\/photos\/[123]\/upload-url$/.test(path))) || (method === "PATCH" && /^users\/me\/photos\/[123]$/.test(path));
  const friendsAllowed=method==='POST'&&(path==='friend-matches'||new RegExp(`^friend-matches/${friendIdPattern}/(accept|reject|unmatch|block|report)$`,'i').test(path));
  if (!allowed&&!friendsAllowed) return NextResponse.json({success: false, error: "Method not allowed."}, {status: 405, headers: {"Cache-Control": "no-store"}});
  return authenticatedProxy(request, path, method);
}
export async function POST(request: NextRequest, context: {params: Promise<{path: string[]}>}) {return mutate(request, context, "POST");}
export async function PATCH(request: NextRequest, context: {params: Promise<{path: string[]}>}) {return mutate(request, context, "PATCH");}
export async function DELETE(request: NextRequest, context: {params: Promise<{path: string[]}>}) {return mutate(request, context, "DELETE");}
