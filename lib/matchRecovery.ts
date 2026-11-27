import type { MatchPreview } from "./matchesApi";
export function newerPreview(
  previous: MatchPreview | undefined,
  incoming: MatchPreview,
): MatchPreview {
  if (!previous) return incoming;
  const delta = Date.parse(incoming.createdAt) - Date.parse(previous.createdAt);
  if (
    delta < 0 ||
    (delta === 0 && previous.id && incoming.id && incoming.id < previous.id)
  )
    return previous;
  return incoming;
}
