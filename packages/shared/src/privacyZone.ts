import { z } from 'zod';

// Matches private.privacy_config and the public.privacy_zones checks (game-design.md §5).
export const privacyZoneLimits = {
  minRadiusM: 100,
  maxRadiusM: 1000,
  maxZones: 5,
  labelMaxLength: 40,
} as const;

/** Raw trails (every fix with its time) are deleted this long after the activity (private.privacy_config). */
export const rawTrailRetentionDays = 30;

/** The radii the app offers. */
export const privacyZoneRadiiM = [100, 200, 500, 1000] as const;

export const privacyZoneInputSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusM: z.number().int().min(privacyZoneLimits.minRadiusM).max(privacyZoneLimits.maxRadiusM),
  // Optional: blank means no label.
  label: z
    .string()
    .trim()
    .max(
      privacyZoneLimits.labelMaxLength,
      `Use ${String(privacyZoneLimits.labelMaxLength)} characters or fewer.`,
    )
    .transform((label) => (label === '' ? null : label)),
});

export type PrivacyZoneInput = z.input<typeof privacyZoneInputSchema>;
export type ParsedPrivacyZoneInput = z.output<typeof privacyZoneInputSchema>;
