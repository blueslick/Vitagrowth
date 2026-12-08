'use client';
// Home-only client helpers for the coach route (Keat). Fallback text comes from lib/prompts.ts.
import type { CoachMode, ReadinessLevel } from '@/lib/prompts';

/** Client-side give-up time. On a timeout the stored fallback stays on screen. */
export const COACH_CLIENT_TIMEOUT_MS = 8000;

/** POST /api/coach. Resolves to the coach's message, or null on timeout, network error, bad status or empty reply. */
export async function askCoach(mode: CoachMode, body: { profile: object; readiness: ReadinessLevel; quests: object[]; recentLog: object[]; planChange?: string }): Promise<string | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), COACH_CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode, ...body }),
      signal: ctl.signal,
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { message?: unknown };
    return typeof j.message === 'string' && j.message.trim() !== '' ? j.message : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Morning message cache: one per date and readiness, kept for this browser tab session only.
// Reads and writes are wrapped because sessionStorage can be blocked or throw.
const morningKey = (date: string, readiness: ReadinessLevel) => `coach:morning:${date}:${readiness}`;

export function readCachedMorning(date: string, readiness: ReadinessLevel): string | null {
  try { return window.sessionStorage.getItem(morningKey(date, readiness)); }
  catch { return null; }
}

export function writeCachedMorning(date: string, readiness: ReadinessLevel, message: string): void {
  try { window.sessionStorage.setItem(morningKey(date, readiness), message); }
  catch { /* not cached; the next visit asks again */ }
}
