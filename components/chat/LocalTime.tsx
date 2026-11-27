"use client";
import { useSyncExternalStore } from "react";
import {
  formatDateDivider,
  formatMessageTime,
  formatRowTime,
} from "@/lib/chatTime";
const subscribe = () => () => {};
export function useLocalCalendar() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
export function LocalTime({
  value,
  kind = "message",
}: {
  value: string;
  kind?: "message" | "row" | "divider";
}) {
  const local = useLocalCalendar();
  return (
    <time dateTime={value}>
      {local
        ? kind === "row"
          ? formatRowTime(value)
          : kind === "divider"
            ? formatDateDivider(value)
            : formatMessageTime(value)
        : "…"}
    </time>
  );
}
