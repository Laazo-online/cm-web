import { NextRequest } from "next/server";
import { authenticatedProxy } from "@/lib/server/authenticatedProxy";
export async function GET(request: NextRequest, context: { params: Promise<{path:string[]}> }) { return authenticatedProxy(request, (await context.params).path.join("/"), "GET", true); }
export async function POST(request: NextRequest, context: { params: Promise<{path:string[]}> }) { return authenticatedProxy(request, (await context.params).path.join("/"), "POST", true); }
