import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { TabBadgeProvider } from "@/hooks/useTabBadges";
import { AuthProvider } from "@/hooks/useAuth";

const bodyFont = localFont({
  variable: "--native-body",
  display: "swap",
  preload: false,
  src: [
    { path: "./fonts/HankenGrotesk_400Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/HankenGrotesk_500Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/HankenGrotesk_600SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/HankenGrotesk_700Bold.ttf", weight: "700", style: "normal" }
  ],
});

const displayFont = localFont({
  variable: "--native-display",
  display: "swap",
  preload: true,
  src: [
    { path: "./fonts/InstrumentSerif_400Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/InstrumentSerif_400Regular_Italic.ttf", weight: "400", style: "italic" }
  ],
});

const monoFont = localFont({
  variable: "--native-mono",
  display: "swap",
  preload: false,
  src: [
    { path: "./fonts/SpaceMono_400Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/SpaceMono_700Bold.ttf", weight: "700", style: "normal" }
  ],
});

export const metadata: Metadata = {
  title: "laazo.",
  description: "anonymous, until it matters.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${displayFont.variable} ${monoFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider><TabBadgeProvider>{children}</TabBadgeProvider></AuthProvider>
      </body>
    </html>
  );
}
