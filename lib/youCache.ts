import type { AccountProfile } from "./accountSettings";
import type { OnboardingStatus } from "./onboarding";
import type { OwnPhoto } from "./profileMedia";

export interface YouProfile {
  account: AccountProfile;
  status: OnboardingStatus;
}

const PROFILE_FRESH_MS = 60_000;
const EMPTY_PHOTOS_FRESH_MS = 60_000;
const listeners = new Set<() => void>();

export function subscribeYouCache(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() {
  for (const listener of listeners) listener();
}

export class YouAccessError extends Error {}

function isYouAccessError(error: unknown) {
  return error instanceof YouAccessError ||
    (error instanceof Error && "status" in error && typeof error.status === "number" &&
      [401, 403, 404, 409].includes(error.status));
}

class Resource<T> {
  value: T | null = null;
  refreshAt = 0;
  private flight: Promise<T | undefined> | null = null;

  set(value: T | null, refreshAt = 0) {
    this.flight = null;
    this.value = value;
    this.refreshAt = refreshAt;
  }

  load(read: () => Promise<T>, deadline: (value: T, startedAt: number) => number, force: boolean) {
    if (this.flight) return this.flight;
    if (!force && this.value !== null && Date.now() < this.refreshAt)
      return Promise.resolve(this.value);

    const startedAt = Date.now();
    const flight = Promise.resolve().then(read).then(
      (value) => {
        if (this.flight !== flight) return undefined;
        this.set(value, deadline(value, startedAt));
        notify();
        return value;
      },
      (error: unknown) => {
        if (this.flight !== flight) return undefined;
        this.flight = null;
        throw error;
      },
    );
    this.flight = flight;
    return flight;
  }
}

interface YouCache {
  subject: string;
  generation: number;
  profile: Resource<YouProfile>;
  photos: Resource<OwnPhoto[]>;
}

let slot: YouCache | undefined;

function matching(subject: string, generation: number) {
  return slot?.subject === subject && slot.generation === generation ? slot : undefined;
}

function getSlot(subject: string, generation: number) {
  const existing = matching(subject, generation);
  if (existing) return existing;
  clearYouCache();
  slot = { subject, generation, profile: new Resource(), photos: new Resource() };
  return slot;
}

export function clearYouCache() {
  if (!slot) return;
  slot.profile.set(null);
  slot.photos.set(null);
  slot = undefined;
  notify();
}

export function getCachedYouProfile(subject: string, generation: number) {
  return matching(subject, generation)?.profile.value ?? null;
}

export function getCachedYouPhotos(subject: string, generation: number) {
  return matching(subject, generation)?.photos.value ?? null;
}

export function getYouPhotosRefreshTime(subject: string, generation: number) {
  return matching(subject, generation)?.photos.refreshAt ?? 0;
}

function photoRefreshTime(photos: OwnPhoto[], startedAt: number) {
  if (!photos.length) return startedAt + EMPTY_PHOTOS_FRESH_MS;
  const lifetime = Math.min(...photos.map(({ expiresIn }) => expiresIn * 1000));
  return startedAt + lifetime - Math.min(30_000, lifetime / 10);
}

export async function loadYouProfile(subject: string, generation: number, read: () => Promise<YouProfile>, force = false) {
  const entry = getSlot(subject, generation);
  try {
    const profile = await entry.profile.load(read, (_, startedAt) => startedAt + PROFILE_FRESH_MS, force);
    if (profile && entry.profile.value === profile && profile.status.onboardingStatus !== "completed")
      invalidateYouPhotos(subject, generation);
    return profile;
  } catch (error) {
    if (slot === entry && isYouAccessError(error)) clearYouCache();
    throw error;
  }
}

export async function loadYouPhotos(subject: string, generation: number, read: () => Promise<OwnPhoto[]>, force = false) {
  const entry = getSlot(subject, generation);
  try {
    return await entry.photos.load(read, photoRefreshTime, force);
  } catch (error) {
    if (slot === entry && isYouAccessError(error)) {
      entry.photos.set(null);
      if (error instanceof Error && "status" in error && error.status === 401)
        clearYouCache();
      else notify();
    }
    throw error;
  }
}

export function updateCachedYouAccount(account: AccountProfile, generation: number) {
  const entry = matching(account.id, generation);
  if (!entry?.profile.value) return;
  entry.profile.set({ ...entry.profile.value, account }, entry.profile.refreshAt);
  notify();
}

export function invalidateYouPhotos(subject: string, generation: number) {
  const entry = matching(subject, generation);
  if (!entry) return;
  entry.photos.set(null);
  notify();
}
