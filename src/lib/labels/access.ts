import type { Session } from '../auth';

/** Labels print without the preview mark for the platform owner and for accounts the owner has unlocked. */
export const labelsUnlocked = (s: Session) => s.isSuper || !!s.org.labelsUnlocked;
