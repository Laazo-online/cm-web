import {
  friendsRequest,
  FriendsApiError,
  sendFriendRequest,
} from "./friendsApi";
import { friendBody, isFriendId } from "./friendsContracts";
import { validExplorePage, validExploreStatus } from "./exploreContracts";
export async function getExploreStatus(subject: string) {
  const value = await friendsRequest(subject, "explore/status");
  if (!validExploreStatus(value))
    throw new FriendsApiError(
      "Could not verify Explore status. Refresh to try again.",
      502,
    );
  return value;
}
export async function getExploreCards(subject: string, cursor = 0, restore = false) {
  const value = await friendsRequest(subject, `explore/cards?cursor=${cursor}${restore ? "&restore=1" : ""}`);
  if (!validExplorePage(value, subject))
    throw new FriendsApiError(
      "Could not confirm the Explore cards. Check status before loading another batch.",
      502,
    );
  return value;
}
export async function markExploreOpened(subject: string, id: string) {
  const value = await friendsRequest(
    subject,
    `explore/candidates/${id}/opened`,
    "POST",
    {},
  );
  if (
    !value ||
    typeof value !== "object" ||
    (value as { ok?: unknown }).ok !== true
  )
    throw new FriendsApiError("Could not record the opened card.", 502);
}
export async function reportExplore(
  subject: string,
  id: string,
  reason?: string,
  details?: string,
) {
  const value = await friendsRequest(
    subject,
    `explore/candidates/${id}/report`,
    "POST",
    friendBody("report", reason, details),
  );
  if (
    !value ||
    typeof value !== "object" ||
    !isFriendId((value as { reportId?: unknown }).reportId)
  )
    throw new FriendsApiError(
      "The report acknowledgment could not be verified.",
      502,
    );
  return value as { reportId: string };
}
export { sendFriendRequest };
