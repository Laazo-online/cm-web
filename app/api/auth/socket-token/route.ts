import { NextRequest } from "next/server";
import { sessionEndpoint } from "@/lib/server/authenticatedProxy";
export function GET(request: NextRequest) { return sessionEndpoint(request, true); }
