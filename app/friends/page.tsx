import { FriendsBoard } from "@/components/friends/FriendsBoard";
import { isFriendId } from "@/lib/friendsContracts";
export default async function FriendsPage({
  searchParams,
}: {
  searchParams: Promise<{ requestId?: string; friendshipId?: string }>;
}) {
  const { requestId, friendshipId } = await searchParams;
  return (
    <FriendsBoard
      requestId={isFriendId(requestId) ? requestId : undefined}
      friendshipId={isFriendId(friendshipId) ? friendshipId : undefined}
    />
  );
}
