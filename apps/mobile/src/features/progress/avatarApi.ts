import type { QabzaClient } from '@/lib/supabase';

// The player's profile picture in the private `avatars` bucket: one JPEG at <user id>/avatar.jpg (Storage RLS allows
// only that path, 512 KB, image/jpeg). Plain functions that take the client.

export const avatarBucket = 'avatars';
/** Long enough to show the picture for a session; a new URL is made each time the profile loads. */
const signedUrlTtlS = 60 * 60;

export const avatarPath = (userId: string) => `${userId}/avatar.jpg`;

/** Uploads (or replaces) the picture: JPEG bytes. */
export async function uploadAvatar(
  client: QabzaClient,
  userId: string,
  jpeg: ArrayBuffer,
): Promise<void> {
  const { error } = await client.storage
    .from(avatarBucket)
    .upload(avatarPath(userId), jpeg, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
}

/** Removes the picture. Removing one that doesn't exist is not an error. */
export async function removeAvatar(client: QabzaClient, userId: string): Promise<void> {
  const { error } = await client.storage.from(avatarBucket).remove([avatarPath(userId)]);
  if (error) throw error;
}

/** A short-lived URL for the player's own picture (the bucket is private). */
export async function avatarUrl(client: QabzaClient, userId: string): Promise<string> {
  const { data, error } = await client.storage
    .from(avatarBucket)
    .createSignedUrl(avatarPath(userId), signedUrlTtlS);
  if (error) throw error;
  return data.signedUrl;
}

/**
 * Short-lived URLs for other players' pictures (any signed-in player can read the bucket, step 24), one request for
 * the lot: path → URL. Paths that fail to sign are left out, so a row falls back to the initial.
 */
export async function avatarUrls(
  client: QabzaClient,
  paths: readonly string[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths)];
  if (unique.length === 0) return {};
  const { data, error } = await client.storage
    .from(avatarBucket)
    .createSignedUrls(unique, signedUrlTtlS);
  if (error) throw error;
  const urls: Record<string, string> = {};
  for (const item of data) {
    if (!item.error && item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return urls;
}
