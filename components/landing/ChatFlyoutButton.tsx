"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AndroidLogoIcon } from "@phosphor-icons/react/dist/ssr/AndroidLogo";
import { AppleLogoIcon } from "@phosphor-icons/react/dist/ssr/AppleLogo";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { ChatCircleTextIcon } from "@phosphor-icons/react/dist/ssr/ChatCircleText";
import { FLYOUT_GAP, getFlyoutPosition } from "@/lib/flyoutPosition";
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
 * devices, since tap fires a click) reveals the Android and iOS downloads.
 */
export function ChatFlyoutButton({
  variant = "sand",
  size = "md",
}: ChatFlyoutButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const flyoutId = useId();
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

  useLayoutEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    const flyout = flyoutRef.current;
    const panel = panelRef.current;
    if (!button || !flyout || !panel) return;

    const updatePosition = () => {
      const viewport = window.visualViewport;
      const visible = {
        left: viewport?.offsetLeft ?? 0,
        top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? document.documentElement.clientWidth,
        height: viewport?.height ?? window.innerHeight,
      };
      // Set width before measuring so wrapped text is included in the height.
      flyout.style.width = `${Math.min(264, Math.max(0, visible.width - 24))}px`;
      const contentHeight = Math.max(panel.scrollHeight + 2, panel.getBoundingClientRect().height);
      const position = getFlyoutPosition(button.getBoundingClientRect(), visible, contentHeight);
      Object.assign(flyout.style, {
        left: `${position.left}px`,
        top: `${position.top}px`,
        paddingTop: position.upward ? "0px" : `${FLYOUT_GAP}px`,
        paddingBottom: position.upward ? `${FLYOUT_GAP}px` : "0px",
        visibility: "visible",
      });
      panel.style.maxHeight = `${position.maxHeight}px`;
    };

    const handleScroll = (event: Event) => {
      // Scrolling the menu itself must preserve its scroll position.
      if (event.target instanceof Node && panel.contains(event.target)) return;
      updatePosition();
    };

    updatePosition();
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !flyoutRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  useEffect(() => () => cancelClose(), []);

  return (
    <div
      ref={containerRef}
      className="relative inline-flex"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        cancelClose();
        setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") scheduleClose();
      }}
      onBlur={(event) => {
        const target = event.relatedTarget as Node;
        if (!containerRef.current?.contains(target) && !flyoutRef.current?.contains(target)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? flyoutId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || (event.key === "Tab" && open && !event.shiftKey)) {
            event.preventDefault();
            cancelClose();
            setOpen(true);
            requestAnimationFrame(() => panelRef.current?.querySelector("a")?.focus());
          }
        }}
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

      {open && createPortal(
        <div
          ref={flyoutRef}
          id={flyoutId}
          className="fixed z-[100]"
          style={{ visibility: "hidden" }}
          onPointerEnter={cancelClose}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") scheduleClose();
          }}
          onFocus={cancelClose}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node) && !containerRef.current?.contains(event.relatedTarget as Node)) {
              setOpen(false);
            }
          }}
        >
          <div ref={panelRef} className="lz-scrollbar flex flex-col gap-1 overflow-y-auto overscroll-contain rounded-[18px] border border-(--border-strong) bg-(--fern-700) p-2 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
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
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
