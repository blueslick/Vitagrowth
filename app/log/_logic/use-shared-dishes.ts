// State and actions for the Shared dishes screen (T41, Dan). No markup here: the page renders this.
// Claude only lists the dishes. Every portion and total comes from shared-dishes.ts.
'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { Meal } from '@/lib/types';
import { entriesOn, useAppState } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import { requestDishes } from './dishes-api';
import { readPhoto, type PhotoData } from './photo';
import { saveLogEntry, newEntryId, useRequireProfile } from './store';
import { MAX_MACRO_G, MAX_MEAL_KCAL, MAX_NAME_LENGTH, parseWhole } from './limits';
import {
  MAX_PEOPLE,
  buildMealName,
  cleanPeople,
  portionsDiffer,
  recommendPortions,
  stepPortion,
  totalsFor,
  type DishFigures,
  type SharedDish,
} from './shared-dishes';

export const MAX_PHOTOS = 4;
// Photos together stay under the route's 4,000,000 character cap (Vercel's body limit is 4.5 MB).
const MAX_TOTAL_PHOTO_CHARS = 3_800_000;
// How many dishes one table can hold; matches what the route accepts from Claude.
export const MAX_DISHES = 8;

export type SharedPhase = 'input' | 'loading' | 'review' | 'not_food';

export interface ReviewDish extends SharedDish {
  confidence?: 'low' | 'medium' | 'high';
  manual: boolean; // typed in by the user: no macro estimate, stored as 0 g
}
export interface ManualDishDraft { name: string; kcal: string }

const EMPTY_MANUAL: ManualDishDraft = { name: '', kcal: '' };

export function useSharedDishes() {
  const router = useRouter();
  useRequireProfile();
  const appState = useAppState();

  const [phase, setPhase] = useState<SharedPhase>('input');
  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [dishes, setDishes] = useState<ReviewDish[]>([]);
  const [people, setPeopleState] = useState(2);
  // null = use the recommendation; a list = the user stepped at least one portion.
  const [chosen, setChosen] = useState<number[] | null>(null);
  // Dishes added or removed by hand count as an edit even if the portions match.
  const [dishesEdited, setDishesEdited] = useState(false);
  const [manual, setManual] = useState<ManualDishDraft>(EMPTY_MANUAL);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Calories left today = the plan's target minus the meals already logged today.
  const target = appState?.plan.calorieTarget ?? 0;
  const eatenToday = appState
    ? entriesOn(appState, todayStr()).reduce((s, e) => (e.type === 'meal' ? s + e.data.kcal : s), 0)
    : 0;
  const remaining = Math.max(0, target - eatenToday);

  const recommended = useMemo(
    () => recommendPortions(dishes, people, remaining),
    [dishes, people, remaining],
  );
  const portions = chosen ?? recommended;
  const totals: DishFigures = useMemo(() => totalsFor(dishes, portions), [dishes, portions]);
  const edited = dishesEdited || (chosen !== null && portionsDiffer(chosen, recommended));

  const hasInput = photos.length > 0 || text.trim() !== '';
  const canAnalyse = hasInput && phase !== 'loading';

  // ---- input screen ----
  async function addPhotos(files: FileList | null) {
    setPhotoError(null);
    if (!files || files.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(files).slice(0, room);
    const added: PhotoData[] = [];
    let failedRead = false;
    for (const file of picked) {
      try {
        added.push(await readPhoto(file));
      } catch {
        failedRead = true;
      }
    }
    const next = [...photos, ...added];
    if (next.reduce((s, p) => s + p.imageBase64.length, 0) > MAX_TOTAL_PHOTO_CHARS) {
      setPhotoError('Those photos are too big together. Remove one or choose smaller ones.');
      return;
    }
    setPhotos(next);
    if (failedRead) setPhotoError('One file could not be read as a photo. Try another.');
    else if (files.length > room) setPhotoError(`Only ${MAX_PHOTOS} photos fit. The rest were left out.`);
  }

  function removePhoto(index: number) {
    setPhotoError(null);
    setPhotos((list) => list.filter((_, i) => i !== index));
  }

  async function analyse() {
    if (!canAnalyse) return;
    setNotice(null);
    setPhase('loading');
    try {
      const reply = await requestDishes({
        ...(photos.length > 0 ? { images: photos.map((p) => p.imageBase64) } : {}),
        text: text.trim() || undefined,
      });
      if ('error' in reply && reply.error === 'not_food') {
        setPhase('not_food');
        return;
      }
      if ('error' in reply) {
        openManual("We couldn't read that table. Add the dishes yourself.");
        return;
      }
      setDishes(reply.dishes.map((d) => ({ ...d, manual: false })));
      setPeopleState(cleanPeople(reply.people));
      setChosen(null);
      setDishesEdited(false);
      setPhase('review');
    } catch {
      openManual('Estimate unavailable right now. Add the dishes yourself.');
    }
  }

  // Opens the review screen with no dishes, so the user can type them in. Used when the scan fails.
  function openManual(message: string | null = null) {
    setNotice(message);
    setDishes([]);
    setPeopleState(cleanPeople(null));
    setChosen(null);
    setDishesEdited(false);
    setManual(EMPTY_MANUAL);
    setPhase('review');
  }

  function tryAgain() {
    setNotice(null);
    setPhase('input');
  }

  // ---- review screen ----
  function setPeople(n: number) {
    setPeopleState(Math.min(MAX_PEOPLE, Math.max(1, Math.round(n))));
    setChosen(null); // a new headcount means a new recommendation
  }

  function stepDish(index: number, direction: 1 | -1) {
    setChosen(portions.map((p, i) => (i === index ? stepPortion(p, direction) : p)));
  }

  function recalculate() {
    setChosen(null);
  }

  function removeDish(index: number) {
    setDishes((list) => list.filter((_, i) => i !== index));
    setChosen(null);
    setDishesEdited(true);
  }

  function updateManual(field: keyof ManualDishDraft, value: string) {
    setManual((m) => ({ ...m, [field]: value }));
  }

  function addManualDish() {
    const name = manual.name.trim();
    const kcal = parseWhole(manual.kcal, 0, MAX_MEAL_KCAL);
    if (name === '' || name.length > 60) {
      setNotice('Give the dish a name (up to 60 characters).');
      return;
    }
    if (kcal === null) {
      setNotice(`Calories must be a whole number up to ${MAX_MEAL_KCAL}.`);
      return;
    }
    if (dishes.length >= MAX_DISHES) {
      setNotice(`A table can hold up to ${MAX_DISHES} dishes here.`);
      return;
    }
    setNotice(null);
    // Typed dishes have no macro estimate, so they are stored as 0 g (same as the manual meal form).
    setDishes((list) => [...list, { name, kcal, protein_g: 0, carbs_g: 0, fat_g: 0, manual: true }]);
    setChosen(null);
    setDishesEdited(true);
    setManual(EMPTY_MANUAL);
  }

  function confirm() {
    if (dishes.length === 0 || totals.kcal <= 0) {
      setNotice('Choose a portion of at least one dish.');
      return;
    }
    if (
      totals.kcal > MAX_MEAL_KCAL ||
      totals.protein_g > MAX_MACRO_G ||
      totals.carbs_g > MAX_MACRO_G ||
      totals.fat_g > MAX_MACRO_G
    ) {
      setNotice(`That is more than one meal can hold (up to ${MAX_MEAL_KCAL} kcal). Lower a portion.`);
      return;
    }
    const aiRead = dishes.some((d) => !d.manual);
    const source: Meal['source'] = !aiRead ? 'manual' : photos.length > 0 ? 'photo' : 'text';
    setSaving(true);
    setNotice(null);
    try {
      saveLogEntry({
        id: newEntryId(),
        date: todayStr(),
        type: 'meal',
        data: {
          name: buildMealName(dishes, portions, MAX_NAME_LENGTH),
          kcal: totals.kcal,
          protein_g: totals.protein_g,
          carbs_g: totals.carbs_g,
          fat_g: totals.fat_g,
          source,
          edited,
        },
      });
      router.push('/');
    } catch {
      setSaving(false);
      setNotice("Couldn't save this meal. Try again.");
    }
  }

  return {
    // view state
    phase, photos, photoError, text, dishes, people, portions, recommended, totals, edited,
    manual, notice, saving, canAnalyse, remaining, target, eatenToday,
    // actions
    setText, addPhotos, removePhoto, analyse, openManual, tryAgain,
    setPeople, stepDish, recalculate, removeDish, updateManual, addManualDish, confirm,
  };
}
