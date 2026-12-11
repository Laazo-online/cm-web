import Link from "next/link";
import { AndroidLogoIcon } from "@phosphor-icons/react/dist/ssr/AndroidLogo";
import { AppleLogoIcon } from "@phosphor-icons/react/dist/ssr/AppleLogo";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { pillButtonClassName, type PillButtonSize, type PillButtonVariant } from "./pillButtonStyles";

export function ChatFlyoutButton({ variant = "sand", size = "md" }: {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
}) {
  const accountButton = "flex min-h-11 items-center justify-center rounded-full bg-(--accent) text-(--accent-text) transition-[background-color,scale] hover:bg-(--sand-400) active:scale-[0.97]";
  const androidUrl = process.env.ANDROID_PLAY_STORE_URL;
  const androidLabel = <><AndroidLogoIcon size={22} /><span className="flex-1">Android</span><small>{androidUrl ? "Google Play ↗" : "Coming soon"}</small></>;
  const row = "flex items-center gap-3 rounded-xl px-3 py-3";
  return (
    <details className="group relative w-fit max-w-full text-center">
      <summary className={pillButtonClassName(variant, size, "w-full list-none focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden")}>
        Start connecting <CaretDownIcon size={16} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className={`absolute top-full z-20 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-(--hairline-strong) bg-(--surface-elevated) p-2.5 text-left text-sm font-semibold text-(--text) shadow-lg ${variant === "fern" ? "left-1/2 -translate-x-1/2" : "left-0"}`}>
        <nav aria-label="Account access" className="mb-1.5 grid grid-cols-2 gap-2 border-b border-(--hairline-strong) pb-3">
          <Link href="/login?mode=login" className={accountButton}>Log in</Link>
          <Link href="/login?mode=signup" className={accountButton}>Sign up</Link>
        </nav>
        {androidUrl ? <a href={androidUrl} target="_blank" rel="noopener noreferrer" className={row + " text-(--focus) hover:bg-(--surface)"}>{androidLabel}</a>
          : <div className={row}>{androidLabel}</div>}
        <div className={row + " text-(--text-muted)"}><AppleLogoIcon size={22} /><span className="flex-1">iOS</span><small>Coming soon</small></div>
      </div>
    </details>
  );
}
