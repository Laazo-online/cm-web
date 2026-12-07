import Link from "next/link";
import { ChatCircleTextIcon } from "@phosphor-icons/react/dist/ssr/ChatCircleText";
import {
  pillButtonClassName,
  type PillButtonSize,
  type PillButtonVariant,
} from "./pillButtonStyles";

export function ChatFlyoutButton({
  variant = "sand",
  size = "md",
}: {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Link
        href="/onboarding"
        prefetch={false}
        className={pillButtonClassName(
          variant,
          size,
          "focus-visible:outline-2 focus-visible:outline-offset-4",
        )}
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        <ChatCircleTextIcon size={22} weight="fill" />
        Open web app
      </Link>
      <p className="max-w-72 text-center text-sm">
        Mobile download links are not available yet.
      </p>
    </div>
  );
}
