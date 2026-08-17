"use client";

import { useEffect, useRef, useState } from "react";
import { AndroidLogoIcon } from "@phosphor-icons/react/dist/ssr/AndroidLogo";
import { AppleLogoIcon } from "@phosphor-icons/react/dist/ssr/AppleLogo";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { ChatCircleTextIcon } from "@phosphor-icons/react/dist/ssr/ChatCircleText";
import { GlobeIcon } from "@phosphor-icons/react/dist/ssr/Globe";
import { useClickOutside } from "@/hooks/useClickOutside";
import { FlyoutOption } from "./FlyoutOption";
import {
  pillButtonClassName,
  type PillButtonSize,
  type PillButtonVariant,
} from "./pillButtonStyles";

interface ChatFlyoutButtonProps {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
}

const CLOSE_DELAY_MS = 150;

/**
 * The single "Start chatting now" CTA. Hovering (or tapping, on touch
 * devices, since tap fires a click) reveals the three real ways in:
 * download for Android, download for iOS, or jump into the web chat.
 */
export function ChatFlyoutButton({
  variant = "sand",
  size = "md",
}: ChatFlyoutButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = () => {
    if (closeTimeout.current) {
      clearTimeout(closeTimeout.current);
      closeTimeout.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimeout.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  useClickOutside(containerRef, () => setOpen(false), open);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => () => cancelClose(), []);

  return (
    <div
      ref={containerRef}
      className="relative inline-flex"
      onMouseEnter={() => {
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={pillButtonClassName(variant, size)}
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        <ChatCircleTextIcon size={22} weight="fill" />
        Start chatting now
        <CaretDownIcon
          size={14}
          weight="bold"
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute top-full left-1/2 z-50 w-[264px] -translate-x-1/2 pt-3">
          <div className="flex flex-col gap-1 rounded-[18px] border border-(--border-strong) bg-(--fern-700) p-2 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <FlyoutOption
              href="#"
              icon={<AndroidLogoIcon size={18} weight="fill" />}
            >
              Download for Android
            </FlyoutOption>
            <FlyoutOption
              href="#"
              icon={<AppleLogoIcon size={18} weight="fill" />}
            >
              Download for iOS
            </FlyoutOption>
            <FlyoutOption href="#" icon={<GlobeIcon size={18} />}>
              Chat on web
            </FlyoutOption>
          </div>
        </div>
      )}
    </div>
  );
}
