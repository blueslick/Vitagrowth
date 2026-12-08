// State and actions for the "Several things" screen (T44 + T41, Dan). No markup here: the page renders this.
// Claude only estimates each item. Every sum, share, portion and saved number comes from code
// (shared-dishes.ts). Each item is saved as its own Meal entry with the meal time as a name prefix.
'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import type { LogEntry, Meal } from '@/lib/types';
import { entriesOn, useAppState } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import { requestDishes } from './dishes-api';
import { readPhoto, type PhotoData } from './photo';
import { saveLogEntry, newEntryId, useRequireProfile } from './store';
import { MAX_MACRO_G, MAX_MEAL_KCAL, MAX_NAME_LENGTH, parseWhole } from './limits';
import {
  MEAL_SHARE_OF_REMAINING,
  MAX_PEOPLE,
  cleanPeople,
  defaultSlot,
  formatPortion,
  recommendPortions,
  scaleDish,
  slotMealName,
  totalsFor,
  type DishFigures,
  type MealSlot,
  type SharedDish,
} from './shared-dishes';

export const MAX_PHOTOS = 4;
// Photos together stay under the route's 4,000,000 character cap (Vercel's body limit is 4.5 MB).
const MAX_TOTAL_PHOTO_CHARS = 3_800_000;
// How many items one sitting can hold; matches what the route accepts from Claude.
export const MAX_ITEMS = 8;

export type SharedPhase = 'input' | 'loading' | 'review' | 'not_food';

export interface Item extends SharedDish {
  id: number;
  confidence?: 'low' | 'medium' | 'high';
  ingredients?: string[];
  manual: boolean;      // typed in by the user: no macro estimate, stored as 0 g
  shared: boolean;      // true = a shared dish, so only a portion of it is eaten
  est: DishFigures;     // Claude's original numbers; edited calories scale the macros from these
  kcalText: string;     // what is typed in the calories box
}
export interface ManualItemDraft { name: string; kcal: string }

const EMPTY_MANUAL: ManualItemDraft = { name: '', kcal: '' };

// A copy of the map without one id.
function withoutKey(map: Record<number, number>, id: number): Record<number, number> {
  const copy = { ...map };
  delete copy[id];
  return copy;
}

export const isKcalValid = (item: Item) => parseWhole(item.kcalText, 0, MAX_MEAL_KCAL) !== null;

export function useSharedDishes() {
  const router = useRouter();
  useRequireProfile();
  const appState = useAppState();
  const nextId = useRef(1);

  const [phase, setPhase] = useState<SharedPhase>('input');
  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [people, setPeopleState] = useState(2);
  // Portions the user picked for shared items, by item id. Anything missing uses the recommendation.
  const [choice, setChoice] = useState<Record<number, number>>({});
  const [slot, setSlot] = useState<MealSlot>(() => defaultSlot(new Date().getHours()));
  const [manual, setManual] = useState<ManualItemDraft>(EMPTY_MANUAL);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Today so far, read only from the store: the plan's target and the meals already logged today.
  const target = appState?.plan.calorieTarget ?? 0;
  const eatenToday = appState
    ? entriesOn(appState, todayStr()).reduce((s, e) => (e.type === 'meal' ? s + e.data.kcal : s), 0)
    : 0;
  const remaining = Math.max(0, target - eatenToday);

  // Recommended portion for each shared item. Items that are not shared use their share of the
  // meal budget first, and what is left is what the shared dishes may take.
  const recommended = useMemo(() => {
    const shared = items.filter((i) => i.shared);
    const wholeKcal = items.filter((i) => !i.shared).reduce((s, i) => s + i.kcal, 0);
    const budgetLeft = Math.max(0, MEAL_SHARE_OF_REMAINING * remaining - wholeKcal);
    const picks = recommendPortions(shared, people, budgetLeft / MEAL_SHARE_OF_REMAINING);
    return new Map(shared.map((i, n) => [i.id, picks[n]]));
  }, [items, people, remaining]);

  const portions = items.map((i) => (i.shared ? (choice[i.id] ?? recommended.get(i.id) ?? 1) : 1));
  const parts = items.map((i, n) => scaleDish(i, portions[n]));
  const totals = useMemo(
    () => totalsFor(items, items.map((i) => (i.shared ? (choice[i.id] ?? recommended.get(i.id) ?? 1) : 1))),
    [items, choice, recommended],
  );
  const hasSharedChange = items.some((i) => i.shared && choice[i.id] !== undefined && choice[i.id] !== recommended.get(i.id));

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
        openManual("We couldn't read that. Add what you had yourself.");
        return;
      }
      setItems(
        reply.dishes.map((d) => ({
          ...d,
          id: nextId.current++,
          manual: false,
          shared: false,
          est: { kcal: d.kcal, protein_g: d.protein_g, carbs_g: d.carbs_g, fat_g: d.fat_g },
          kcalText: String(d.kcal),
        })),
      );
      setPeopleState(cleanPeople(reply.people));
      setChoice({});
      setPhase('review');
    } catch {
      openManual('Estimate unavailable right now. Add what you had yourself.');
    }
  }

  // Opens the review screen with no items, so the user can type them in. Used when the scan fails.
  function openManual(message: string | null = null) {
    setNotice(message);
    setItems([]);
    setPeopleState(cleanPeople(null));
    setChoice({});
    setManual(EMPTY_MANUAL);
    setPhase('review');
  }

  function tryAgain() {
    setNotice(null);
    setPhase('input');
  }

  // ---- review screen ----
  function setItemKcal(id: number, value: string) {
    setItems((list) =>
      list.map((i) => {
        if (i.id !== id) return i;
        const n = parseWhole(value, 0, MAX_MEAL_KCAL);
        if (n === null) return { ...i, kcalText: value };
        // Edited calories scale the macros from Claude's numbers, so the three stay in step.
        const k = i.est.kcal > 0 ? n / i.est.kcal : 1;
        return {
          ...i,
          kcalText: value,
          kcal: n,
          protein_g: Math.round(i.est.protein_g * k),
          carbs_g: Math.round(i.est.carbs_g * k),
          fat_g: Math.round(i.est.fat_g * k),
        };
      }),
    );
  }

  function toggleShared(id: number) {
    setItems((list) => list.map((i) => (i.id === id ? { ...i, shared: !i.shared } : i)));
    setChoice((c) => withoutKey(c, id));
  }

  function setPortion(id: number, portion: number) {
    setChoice((c) => ({ ...c, [id]: portion }));
  }

  function setPeople(n: number) {
    setPeopleState(Math.min(MAX_PEOPLE, Math.max(1, Math.round(n))));
    setChoice({}); // a new headcount means new recommendations
  }

  function recalculate() {
    setChoice({});
  }

  function removeItem(id: number) {
    setItems((list) => list.filter((i) => i.id !== id));
    setChoice((c) => withoutKey(c, id));
  }

  function updateManual(field: keyof ManualItemDraft, value: string) {
    setManual((m) => ({ ...m, [field]: value }));
  }

  function addManualItem() {
    const name = manual.name.trim();
    const kcal = parseWhole(manual.kcal, 0, MAX_MEAL_KCAL);
    if (name === '' || name.length > 60) {
      setNotice('Give it a name (up to 60 characters).');
      return;
    }
    if (kcal === null) {
      setNotice(`Calories must be a whole number up to ${MAX_MEAL_KCAL}.`);
      return;
    }
    if (items.length >= MAX_ITEMS) {
      setNotice(`Up to ${MAX_ITEMS} items fit in one go.`);
      return;
    }
    setNotice(null);
    // Typed items have no macro estimate, so they are stored as 0 g (same as the manual meal form).
    setItems((list) => [
      ...list,
      {
        id: nextId.current++, name, kcal, protein_g: 0, carbs_g: 0, fat_g: 0,
        manual: true, shared: false, est: { kcal, protein_g: 0, carbs_g: 0, fat_g: 0 }, kcalText: String(kcal),
      },
    ]);
    setManual(EMPTY_MANUAL);
  }

  function confirm() {
    if (items.length === 0 || totals.kcal <= 0) {
      setNotice('Add at least one item with calories.');
      return;
    }
    if (!items.every(isKcalValid)) {
      setNotice(`Use whole numbers for calories, up to ${MAX_MEAL_KCAL}.`);
      return;
    }
    const entries: LogEntry[] = [];
    for (const [n, item] of items.entries()) {
      const part = parts[n];
      if (part.kcal > MAX_MEAL_KCAL || part.protein_g > MAX_MACRO_G || part.carbs_g > MAX_MACRO_G || part.fat_g > MAX_MACRO_G) {
        setNotice(`${item.name} is more than one meal can hold. Lower its calories or portion.`);
        return;
      }
      const source: Meal['source'] = item.manual ? 'manual' : photos.length > 0 ? 'photo' : 'text';
      const edited = item.kcal !== item.est.kcal || (item.shared && portions[n] !== recommended.get(item.id));
      const portionLabel = item.shared && portions[n] < 1 ? formatPortion(portions[n]) : '';
      entries.push({
        id: newEntryId(),
        date: todayStr(),
        type: 'meal',
        data: {
          name: slotMealName(slot, item.name, portionLabel, MAX_NAME_LENGTH),
          kcal: part.kcal, protein_g: part.protein_g, carbs_g: part.carbs_g, fat_g: part.fat_g,
          source, edited,
        },
      });
    }
    setSaving(true);
    setNotice(null);
    try {
      for (const entry of entries) saveLogEntry(entry);
      router.push('/');
    } catch {
      setSaving(false);
      setNotice("Couldn't save everything. Check Home before trying again.");
    }
  }

  return {
    // view state
    phase, photos, photoError, text, items, people, portions, parts, totals, recommended, slot,
    manual, notice, saving, canAnalyse, remaining, target, eatenToday, hasSharedChange,
    // actions
    setText, addPhotos, removePhoto, analyse, openManual, tryAgain, setSlot,
    setItemKcal, toggleShared, setPortion, setPeople, recalculate, removeItem,
    updateManual, addManualItem, confirm,
  };
}
