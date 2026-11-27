export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  return Number.isFinite(date.getTime())
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";
}
export function isSameCalendarDay(a: string, b: string, local = true): boolean {
  const x = new Date(a),
    y = new Date(b);
  if (!Number.isFinite(x.getTime()) || !Number.isFinite(y.getTime()))
    return false;
  return local
    ? x.getFullYear() === y.getFullYear() &&
        x.getMonth() === y.getMonth() &&
        x.getDate() === y.getDate()
    : x.toISOString().slice(0, 10) === y.toISOString().slice(0, 10);
}
function calendarDistance(a: Date, b: Date) {
  return (
    (Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
      Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) /
    86400000
  );
}
export function formatRowTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const days = calendarDistance(now, date);
  if (days === 0) return formatMessageTime(iso);
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7)
    return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}
export function formatDateDivider(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const days = calendarDistance(now, date);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString([], {
    month: "long",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}
