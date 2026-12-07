import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return {};
  const realtime = process.env.NEXT_PUBLIC_REALTIME_URL || "http://localhost:3000";
  return {
    async rewrites() {
      return [{ source: "/cm-realtime", destination: new URL("/socket.io/", realtime).href }];
    },
  };
}
