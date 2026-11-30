export type LocationAccess = 'checking' | 'ask' | 'blocked' | 'granted';

/** The parts of an expo-location permission response the map needs. */
export interface PermissionSnapshot {
  granted: boolean;
  canAskAgain: boolean;
}

/** null means the permission hasn't been read yet. "blocked" means only the system settings can change it. */
export function toLocationAccess(permission: PermissionSnapshot | null): LocationAccess {
  if (permission === null) return 'checking';
  if (permission.granted) return 'granted';
  return permission.canAskAgain ? 'ask' : 'blocked';
}
