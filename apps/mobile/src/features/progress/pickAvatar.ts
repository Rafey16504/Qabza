import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { progressConfig } from './progressConfig';

/**
 * Lets the player choose a photo from their library, cropped square, and returns a small local JPEG (or null if they
 * cancelled). Resizing here keeps the upload far under the bucket's 512 KB limit.
 */
export async function pickAvatar(): Promise<string | null> {
  const picked = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;

  const image = await ImageManipulator.manipulate(asset.uri)
    .resize({ width: progressConfig.avatarSizePx, height: progressConfig.avatarSizePx })
    .renderAsync();
  const saved = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: progressConfig.avatarJpegQuality,
  });
  return saved.uri;
}
