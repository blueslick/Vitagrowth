// The one place the logging screens write to the browser store.
// Wraps Keat's addEntry in lib/store.ts, so Home reads the same entries.
import type { LogEntry } from '@/lib/types';
import { addEntry } from '@/lib/store';

// Appends one entry to the app state. Throws if the browser refuses the write
// (for example a full localStorage), so the calling screen can show an error.
export function saveLogEntry(entry: LogEntry): void {
  addEntry(entry);
  // addEntry does not report failure itself; a refused write surfaces as a thrown error from localStorage.
}

export function newEntryId(): string {
  return crypto.randomUUID();
}
