// Readiness from the daily check-in (build spec: "Readiness: getReadiness").
import type { Checkin, Readiness } from '../types';

export function getReadiness(c: Checkin): Readiness {
  // Low is checked first, so one bad signal is enough.
  if (c.sleepHours < 6 || c.mood <= 2 || c.energy === 'low') return 'low';
  if (c.sleepHours >= 7 && c.mood >= 4 && (c.energy === 'ok' || c.energy === 'high')) {
    return 'high';
  }
  return 'medium';
}
