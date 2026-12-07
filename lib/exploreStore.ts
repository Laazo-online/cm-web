import { ExploreOwner } from "./exploreOwner";
import {
  getExploreStatus,
  getExploreCards,
  sendFriendRequest,
  reportExplore,
  markExploreOpened,
} from "./exploreApi";
import {
  readExploreCache,
  saveExploreCache,
  clearExploreCache,
} from "./exploreCache";
let slot:
  { subject: string; generation: number; owner: ExploreOwner } | undefined;
export function clearExploreData(subject?: string) {
  if (slot && (!subject || slot.subject === subject)) {
    slot.owner.forget();
    slot = undefined;
  }
  clearExploreCache(subject);
}
export function exploreOwner(subject: string, generation: number) {
  if (slot?.subject === subject && slot.generation === generation)
    return slot.owner;
  slot = {
    subject,
    generation,
    owner: new ExploreOwner(
      subject,
      {
        readStatus: () => getExploreStatus(subject),
        readPage: (cursor, restore) => getExploreCards(subject, cursor, restore),
        send: (id, text) => sendFriendRequest(subject, id, text),
        report: (id, reason, details) =>
          reportExplore(subject, id, reason, details),
        opened: (id) => markExploreOpened(subject, id),
        save: (value) => saveExploreCache(subject, value),
        clear: () => clearExploreCache(subject),
      },
      readExploreCache(subject),
    ),
  };
  return slot.owner;
}
