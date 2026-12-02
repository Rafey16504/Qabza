export const progressConfig = {
  /** Square side the picture is resized to before upload. */
  avatarSizePx: 512,
  /** JPEG quality (0–1); 512 px at 0.8 is roughly 50–120 KB, under the bucket's 512 KB limit. */
  avatarJpegQuality: 0.8,
} as const;
