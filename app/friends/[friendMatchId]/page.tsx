import { notFound } from "next/navigation";
import { isFriendId } from "@/lib/friendsContracts";
import { FriendChat } from "@/components/friends/FriendChat";
export default async function FriendChatPage({
  params,
}: {
  params: Promise<{ friendMatchId: string }>;
}) {
  const { friendMatchId } = await params;
  if (!isFriendId(friendMatchId)) notFound();
  return <FriendChat key={friendMatchId} id={friendMatchId} />;
}
