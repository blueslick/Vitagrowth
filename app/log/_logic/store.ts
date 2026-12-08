// The one place the logging screens write to the browser store.
// Wraps Keat's addEntry in lib/store.ts, so Home reads the same entries.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { LogEntry } from '@/lib/types';
import { addEntry, useAppState, useStoreReady } from '@/lib/store';

// Appends one entry to the app state. Throws if there is nothing to write to (after a reset,
// before onboarding) or if the browser refuses the write (for example a full localStorage),
// so the calling screen can show an error instead of saying "saved".
export function saveLogEntry(entry: LogEntry): void {
  if (!addEntry(entry)) throw new Error('No profile yet: finish onboarding before logging.');
}

// After a reset there is no profile, so a logging screen has nowhere to write. Send the user to
// onboarding once the store has been read, as Home does.
export function useRequireProfile(): void {
  const router = useRouter();
  const ready = useStoreReady();
  const state = useAppState();
  useEffect(() => {
    if (ready && state === null) router.replace('/onboarding');
  }, [ready, state, router]);
}

export function newEntryId(): string {
  return crypto.randomUUID();
}
