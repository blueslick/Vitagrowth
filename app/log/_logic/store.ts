// The one place the logging screens write to the browser store.
// TEMPORARY: lib/store.ts (Keat) is not on main yet. When it lands, replace the
// body of saveLogEntry with his append function and delete the localStorage code here.
// The storage key below is a guess; confirm it with Keat so Home reads the same entries.
import type { AppState, LogEntry } from '@/lib/types';
import { makeSeed } from '@/lib/seed';

const STORE_KEY = 'sji-app-state'; // TODO(Keat): confirm this matches lib/store.ts

// Appends one entry to the app state. Throws if the browser refuses the write,
// so the calling screen can show an error instead of pretending it saved.
export function saveLogEntry(entry: LogEntry): void {
  const raw = window.localStorage.getItem(STORE_KEY);
  const state: AppState = raw ? (JSON.parse(raw) as AppState) : makeSeed();
  state.log = [...state.log, entry];
  window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

export function newEntryId(): string {
  return crypto.randomUUID();
}
