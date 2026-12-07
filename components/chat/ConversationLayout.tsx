"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ModeTabs } from "../ModeTabs";
import { NavRail } from "../matches/NavRail";

const DEFAULT_LIST_WIDTH = 372;
const MAX_LIST_WIDTH = 620;
const MIN_CHAT_WIDTH = 480;
const RESIZE_STEP = 16;

export function ConversationLayout({
  list,
  children,
  showingList,
  hideList = false,
  showTabs,
  friends,
  dating,
  account,
  activePath,
}: {
  list: ReactNode;
  children: ReactNode;
  showingList: boolean;
  hideList?: boolean;
  showTabs: boolean;
  friends: boolean;
  dating: boolean;
  account: string;
  activePath?: string;
}) {
  const split = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [preferredWidth, setPreferredWidth] = useState(DEFAULT_LIST_WIDTH);
  const [maxWidth, setMaxWidth] = useState(DEFAULT_LIST_WIDTH);
  const listWidth = Math.min(preferredWidth, maxWidth);
  const drag = useRef<{ pointer: number; startX: number; startWidth: number }>(
    null,
  );

  useEffect(() => {
    const pane = split.current;
    if (!pane) return;
    const observer = new ResizeObserver(([entry]) => {
      setMaxWidth(
        Math.max(
          DEFAULT_LIST_WIDTH,
          Math.min(
            MAX_LIST_WIDTH,
            Math.floor(entry.contentRect.width - MIN_CHAT_WIDTH),
          ),
        ),
      );
    });
    observer.observe(pane);
    return () => observer.disconnect();
  }, []);

  function resize(width: number) {
    setPreferredWidth(Math.max(DEFAULT_LIST_WIDTH, Math.min(maxWidth, width)));
  }
  return (
    <div
      className={`relative flex h-dvh w-full overflow-hidden bg-(--fern-900) ${showTabs ? "pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-0" : ""}`}
    >
      {showTabs && (
        <ModeTabs dating={dating} friends={friends} account={account} />
      )}
      <NavRail
        dating={dating}
        friendsCompleted={friends}
        account={account}
        activePath={activePath}
      />
      <div ref={split} className="flex min-w-0 flex-1">
        <div
          id={listId}
          style={{ "--match-list-width": `${listWidth}px` } as CSSProperties}
          className={`relative h-full w-full flex-col bg-(--fern-800) ${hideList ? "lg:hidden" : "lg:flex"} lg:w-(--match-list-width) lg:flex-none lg:border-r lg:border-(--border-strong) ${
            showingList ? "flex" : "hidden"
          }`}
        >
          {list}
          {!hideList && (
            <div
              role="separator"
              aria-label="Resize conversation list"
              aria-orientation="vertical"
              aria-controls={listId}
              aria-valuemin={DEFAULT_LIST_WIDTH}
              aria-valuemax={maxWidth}
              aria-valuenow={listWidth}
              tabIndex={0}
              className="group absolute inset-y-0 -right-2 z-10 hidden w-4 touch-none cursor-col-resize select-none items-center justify-center lg:flex"
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0 || drag.current)
                  return;
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = {
                  pointer: event.pointerId,
                  startX: event.clientX,
                  startWidth: listWidth,
                };
                window.getSelection()?.removeAllRanges();
              }}
              onPointerMove={(event) => {
                const active = drag.current;
                if (active?.pointer === event.pointerId)
                  resize(active.startWidth + event.clientX - active.startX);
              }}
              onLostPointerCapture={(event) => {
                if (drag.current?.pointer === event.pointerId)
                  drag.current = null;
              }}
              onKeyDown={(event) => {
                switch (event.key) {
                  case "ArrowLeft":
                    resize(listWidth - RESIZE_STEP);
                    break;
                  case "ArrowRight":
                    resize(listWidth + RESIZE_STEP);
                    break;
                  case "Home":
                    resize(DEFAULT_LIST_WIDTH);
                    break;
                  case "End":
                    resize(maxWidth);
                    break;
                  default:
                    return;
                }
                event.preventDefault();
              }}
            >
              <span
                aria-hidden="true"
                className="h-10 w-1 rounded-full bg-(--border-strong) group-hover:bg-(--accent) group-focus-visible:bg-(--accent)"
              />
            </div>
          )}
        </div>
        <div
          className={`h-full min-w-0 flex-1 lg:flex ${
            showingList ? "hidden" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
