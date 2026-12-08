// State and actions for the meal scan screen. No markup here: the page renders this.
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Meal } from '@/lib/types';
import type { Portion } from '@/lib/prompts';
import { todayStr } from '@/lib/dates';
import { requestMealScan, type MealEstimate } from './meal-api';
import { readPhoto, type PhotoData } from './photo';
import { saveLogEntry, newEntryId, useRequireProfile } from './store';
import { MAX_MACRO_G, MAX_MEAL_KCAL, MAX_NAME_LENGTH, parseWhole } from './limits';

export type MealPhase = 'input' | 'loading' | 'estimate' | 'not_food' | 'manual';
export type EstimateField = 'name' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g';
export type ManualField = 'name' | 'kcal';
export type ScanMode = 'quick' | 'detailed';

// Editable copy of the estimate; numbers are strings while the user types.
export interface EstimateDraft {
  name: string; kcal: string; protein_g: string; carbs_g: string; fat_g: string;
}
export interface ManualDraft { name: string; kcal: string }

const EMPTY_MANUAL: ManualDraft = { name: '', kcal: '' };

export function useMealScan() {
  const router = useRouter();
  useRequireProfile();
  const [phase, setPhase] = useState<MealPhase>('input');
  const [text, setText] = useState('');
  const [mode, setMode] = useState<ScanMode>('quick');
  const [portion, setPortion] = useState<Portion>('regular');
  const [photo, setPhoto] = useState<PhotoData | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [source, setSource] = useState<Meal['source']>('text');
  const [draft, setDraft] = useState<EstimateDraft>({ name: '', kcal: '', protein_g: '', carbs_g: '', fat_g: '' });
  const [manual, setManual] = useState<ManualDraft>(EMPTY_MANUAL);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canEstimate = (photo !== null || text.trim() !== '') && phase !== 'loading';

  async function choosePhoto(file: File | undefined) {
    setPhotoError(null);
    if (!file) return;
    try {
      setPhoto(await readPhoto(file));
    } catch {
      setPhoto(null);
      setPhotoError('That file could not be read as a photo. Try another.');
    }
  }

  function removePhoto() {
    setPhoto(null);
    setPhotoError(null);
  }

  async function submitEstimate() {
    if (!canEstimate) return;
    setNotice(null);
    setPhase('loading');
    const usedPhoto = photo !== null;
    try {
      const reply = await requestMealScan({
        imageBase64: photo?.imageBase64,
        text: text.trim() || undefined,
        // Portion only goes out in detailed mode; quick mode stays as it was.
        ...(mode === 'detailed' ? { portion } : {}),
      });
      if ('error' in reply && reply.error === 'not_food') {
        setPhase('not_food');
        return;
      }
      if ('error' in reply) {
        openManual("We couldn't estimate that meal. Enter it yourself.");
        return;
      }
      setEstimate(reply);
      setSource(usedPhoto ? 'photo' : 'text');
      setDraft({
        name: reply.name,
        kcal: String(reply.kcal),
        protein_g: String(reply.protein_g),
        carbs_g: String(reply.carbs_g),
        fat_g: String(reply.fat_g),
      });
      setPhase('estimate');
    } catch {
      openManual("Estimate unavailable right now. Enter the meal yourself.");
    }
  }

  // Opens the manual form. The input screen calls it with no message; a failed scan passes one.
  function openManual(message: string | null = null) {
    setNotice(message);
    setManual(EMPTY_MANUAL);
    setPhase('manual');
  }

  function updateDraft(field: EstimateField, value: string) {
    setDraft((d) => ({ ...d, [field]: value }));
  }

  function updateManual(field: ManualField, value: string) {
    setManual((m) => ({ ...m, [field]: value }));
  }

  // Shared save path: writes one LogEntry and goes back to Home.
  async function saveMeal(meal: Meal) {
    setSaving(true);
    setNotice(null);
    try {
      saveLogEntry({ id: newEntryId(), date: todayStr(), type: 'meal', data: meal });
      router.push('/');
    } catch {
      setSaving(false);
      setNotice("Couldn't save this meal. Try again.");
    }
  }

  function confirmEstimate() {
    if (!estimate) return;
    const name = draft.name.trim();
    const kcal = parseWhole(draft.kcal, 0, MAX_MEAL_KCAL);
    const protein = parseWhole(draft.protein_g, 0, MAX_MACRO_G);
    const carbs = parseWhole(draft.carbs_g, 0, MAX_MACRO_G);
    const fat = parseWhole(draft.fat_g, 0, MAX_MACRO_G);
    if (name === '' || name.length > MAX_NAME_LENGTH) {
      setNotice(`Give the meal a name (up to ${MAX_NAME_LENGTH} characters).`);
      return;
    }
    if (kcal === null || protein === null || carbs === null || fat === null) {
      setNotice(`Use whole numbers only: calories up to ${MAX_MEAL_KCAL}, macros up to ${MAX_MACRO_G} g.`);
      return;
    }
    const edited =
      name !== estimate.name ||
      kcal !== estimate.kcal ||
      protein !== estimate.protein_g ||
      carbs !== estimate.carbs_g ||
      fat !== estimate.fat_g;
    void saveMeal({ name, kcal, protein_g: protein, carbs_g: carbs, fat_g: fat, source, edited });
  }

  function confirmManual() {
    const name = manual.name.trim();
    const kcal = parseWhole(manual.kcal, 0, MAX_MEAL_KCAL);
    if (name === '' || name.length > MAX_NAME_LENGTH) {
      setNotice(`Give the meal a name (up to ${MAX_NAME_LENGTH} characters).`);
      return;
    }
    if (kcal === null) {
      setNotice(`Calories must be a whole number up to ${MAX_MEAL_KCAL}.`);
      return;
    }
    // Manual entries have no macro estimate, so they are stored as 0 g.
    void saveMeal({ name, kcal, protein_g: 0, carbs_g: 0, fat_g: 0, source: 'manual', edited: false });
  }

  function tryAgain() {
    setNotice(null);
    setPhase('input');
  }

  return {
    // view state
    phase, text, mode, portion, photo, photoError, draft, manual, notice, saving, canEstimate,
    // actions
    setText, setMode, setPortion, choosePhoto, removePhoto, submitEstimate, openManual,
    updateDraft, confirmEstimate,
    updateManual, confirmManual,
    tryAgain,
  };
}
