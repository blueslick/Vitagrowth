// State and actions for the activity form. No markup here: the page renders this.
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ActivityLog } from '@/lib/types';
import { todayStr } from '@/lib/dates';
import { saveLogEntry, newEntryId, useRequireProfile } from './store';
import { MAX_ACTIVITY_MINUTES, MAX_SPORT_LENGTH, MIN_ACTIVITY_MINUTES, parseWhole } from './limits';

export const ACTIVITY_KINDS: { value: ActivityLog['kind']; label: string }[] = [
  { value: 'walk', label: 'Walk' },
  { value: 'run', label: 'Run' },
  { value: 'gym', label: 'Gym' },
  { value: 'cycle', label: 'Cycle' },
  { value: 'other', label: 'Other' },
];

// Shown when Type is Other. 'Something else' reveals a text box for a sport not in this list.
export const SPORT_OPTIONS = [
  'Swim', 'Football', 'Basketball', 'Badminton', 'Tennis', 'Yoga', 'Hike', 'Dance', 'Martial arts',
] as const;
export const SPORT_OTHER = 'Something else';

export const ACTIVITY_EFFORTS: { value: ActivityLog['effort']; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export function useActivityForm() {
  const router = useRouter();
  useRequireProfile();
  const [kind, setKind] = useState<ActivityLog['kind']>('walk');
  const [minutes, setMinutes] = useState('30');
  const [effort, setEffort] = useState<ActivityLog['effort']>('medium');
  const [sportChoice, setSportChoice] = useState<string | null>(null);
  const [sportText, setSportText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The sport name to save: the chosen chip, or the trimmed typed text. Empty when none is named.
  function sportName(): string {
    if (sportChoice === SPORT_OTHER) return sportText.trim().slice(0, MAX_SPORT_LENGTH);
    return sportChoice ?? '';
  }

  function confirm() {
    const mins = parseWhole(minutes, MIN_ACTIVITY_MINUTES, MAX_ACTIVITY_MINUTES);
    if (mins === null) {
      setNotice(`Minutes must be a whole number from ${MIN_ACTIVITY_MINUTES} to ${MAX_ACTIVITY_MINUTES}.`);
      return;
    }
    const sport = kind === 'other' ? sportName() : '';
    if (kind === 'other' && !sport) {
      setNotice(
        sportChoice === SPORT_OTHER
          ? 'Type what the activity was, for example Pilates.'
          : 'Pick which sport it was, or choose Something else.',
      );
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      saveLogEntry({
        id: newEntryId(),
        date: todayStr(),
        type: 'activity',
        data: { kind, minutes: mins, effort, ...(kind === 'other' ? { sport } : {}) },
      });
      router.push('/');
    } catch {
      setSaving(false);
      setNotice("Couldn't save this activity. Try again.");
    }
  }

  return {
    kind, minutes, effort, sportChoice, sportText, notice, saving,
    setKind, setMinutes, setEffort, setSportChoice, setSportText, confirm,
  };
}
