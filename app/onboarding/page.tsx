'use client';
// Onboarding (T23, Shaurya): six questions, one per step, then the Your plan screen.
// Pre-fills from the saved profile. Numbers come from calcPlan; this page only collects answers.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { calcPlan, expectedKgLost, getQuests } from '@/lib/rules';
import { getState, loadDemo, setState, useAppState, useStoreReady } from '@/lib/store';
import { shiftDate, todayStr } from '@/lib/dates';
import type { Activity, Goal, Obstacle, Plan, Profile, Sex } from '@/lib/types';
import { ChoiceGroup, PlanSummary, StepProgress, theme, type ChoiceOption } from '@/components';
import Brand from '@/components/Brand';
import { LIMITS, TOTAL_STEPS, draftFrom, firstError, toProfile, validateStep, type Draft } from './steps';

const TITLES: Record<number, string> = {
  1: "What's your goal?",
  2: 'Over how long?',
  3: 'About you',
  4: 'How active are you now?',
  5: 'How much do you usually sleep?',
  6: 'What usually makes you stop?',
};

const HINTS: Record<number, string> = {
  1: 'This sets how your plan is built.',
  2: 'Your plan runs for this many days.',
  3: 'Used for your calorie target. Your name shows on Home.',
  4: 'Be honest. This sets your calorie target.',
  5: 'Used for your sleep target.',
  6: 'Your coach uses this to choose its tone.',
};

const GOAL_OPTIONS: ChoiceOption<Goal>[] = [
  { value: 'lose_weight', label: 'Lose weight', hint: 'Sets a daily calorie target' },
  { value: 'get_fitter', label: 'Get fitter', hint: 'Keep your weight and build a routine' },
  { value: 'feel_better', label: 'Feel better', hint: 'Sleep, mood and steady habits' },
];
const DAYS_OPTIONS: ChoiceOption<30 | 60 | 90>[] = [
  { value: 30, label: '30 days' },
  { value: 60, label: '60 days' },
  { value: 90, label: '90 days' },
];
const SEX_OPTIONS: ChoiceOption<Sex>[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];
const ACTIVITY_OPTIONS: ChoiceOption<Activity>[] = [
  { value: 'sedentary', label: 'Mostly sitting' },
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'very', label: 'Very active' },
];
const OBSTACLE_OPTIONS: ChoiceOption<Obstacle>[] = [
  { value: 'bored', label: 'Bored' },
  { value: 'tired', label: 'Too tired' },
  { value: 'busy', label: 'Too busy' },
  { value: 'motivation', label: 'Lose motivation' },
];

type Update = <K extends keyof Draft>(key: K, value: Draft[K]) => void;

const shell: CSSProperties = { padding: '20px 16px 32px', display: 'grid', gap: 20 };
const input: CSSProperties = {
  width: '100%', padding: '14px 16px', borderRadius: theme.radius, border: `1px solid ${theme.line}`,
  background: theme.card, color: theme.text, fontSize: 16, fontFamily: 'inherit', boxSizing: 'border-box',
};

export default function OnboardingPage() {
  const ready = useStoreReady();
  const state = useAppState();   // null after a reset: the form starts blank
  return (
    <main style={shell}>
      <Brand />
      {ready ? <Wizard initial={state?.profile ?? null} demo={state === null} /> : <p className="caps">Loading</p>}
    </main>
  );
}

// demo: true only when there is no profile (after a reset), so the demo offer never replaces a saved user.
function Wizard({ initial, demo }: { initial: Profile | null; demo: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial));
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [kgLost, setKgLost] = useState(0);

  const useDemo = () => {
    loadDemo();
    router.replace('/');
  };

  const update: Update = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setError(null);
  };

  const goTo = (n: number) => {
    setError(null);
    setStep(n);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = validateStep(step, draft);
    if (problem) { setError(problem); return; }
    if (step < TOTAL_STEPS) { goTo(step + 1); return; }

    // Finish: every step must be valid, otherwise jump to the first gap.
    const bad = firstError(draft);
    if (bad) { setStep(bad.step); setError(bad.message); return; }
    const profile = toProfile(draft);
    if (!profile) return;
    // calcPlan starts a plan today. Someone changing their answers mid-plan keeps their log, so they keep
    // their start date too: otherwise Home says Day 1 beside a week of ticked days (T48).
    // A new user (no saved plan) or a plan that has already run out starts today.
    const fresh = calcPlan(profile);
    const prevStart = getState()?.plan?.startDate;
    const midPlan = !!prevStart && prevStart <= todayStr() && shiftDate(prevStart, fresh.days - 1) >= todayStr();
    const next = midPlan ? { ...fresh, startDate: prevStart } : fresh;
    setState({ profile, plan: next }); // keeps the existing log
    setPlan(next);
    setKgLost(expectedKgLost(profile, next));
  };

  if (plan) {
    return (
      <>
        <PlanSummary plan={plan} quests={getQuests('medium', plan)} kgLost={kgLost} />
        <Link
          href="/"
          className="btn-primary"
          style={{ display: 'block', textAlign: 'center', boxSizing: 'border-box' }}
        >
          Go to Home
        </Link>
        <button type="button" className="btn-secondary" onClick={() => { setPlan(null); goTo(1); }}>
          Change my answers
        </button>
      </>
    );
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 20 }}>
      <StepProgress step={step} total={TOTAL_STEPS} />
      <div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, lineHeight: 1.2 }}>{TITLES[step]}</h1>
        <p style={{ margin: '6px 0 0', fontSize: 14, color: theme.muted }}>{HINTS[step]}</p>
      </div>

      <Question step={step} draft={draft} update={update} />

      {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: theme.low }}>{error}</p>}

      <div style={{ display: 'flex', gap: 8 }}>
        {step > 1 && (
          <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => goTo(step - 1)}>
            Back
          </button>
        )}
        <button type="submit" className="btn-primary" style={{ flex: step > 1 ? 2 : 1 }}>
          {step === TOTAL_STEPS ? 'See my plan' : 'Next'}
        </button>
      </div>

      {demo && step === 1 && (
        <div style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
          <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={useDemo}>
            Use demo profile (Maya)
          </button>
          <p style={{ margin: 0, fontSize: 13, color: theme.muted }}>Pre-filled with a week of history</p>
        </div>
      )}
    </form>
  );
}

function Question({ step, draft, update }: { step: number; draft: Draft; update: Update }) {
  switch (step) {
    case 1:
      return <ChoiceGroup name="Goal" options={GOAL_OPTIONS} value={draft.goal} onChange={(v) => update('goal', v)} />;

    case 2:
      return (
        <ChoiceGroup name="Plan length" columns={3} options={DAYS_OPTIONS} value={draft.days} onChange={(v) => update('days', v)} />
      );

    case 3:
      return (
        <div style={{ display: 'grid', gap: 14 }}>
          <Field label="First name">
            <input
              style={input} value={draft.name} maxLength={LIMITS.nameMaxLength} autoComplete="given-name"
              onChange={(e) => update('name', e.target.value)}
            />
          </Field>
          <Field label="Age">
            <input
              style={input} inputMode="numeric" value={draft.age}
              onChange={(e) => update('age', e.target.value)}
            />
          </Field>
          <div style={{ display: 'grid', gap: 6 }}>
            <span className="caps">Sex</span>
            <ChoiceGroup name="Sex" columns={2} options={SEX_OPTIONS} value={draft.sex} onChange={(v) => update('sex', v)} />
          </div>
          <Field label="Height (cm)">
            <input
              style={input} inputMode="decimal" value={draft.heightCm}
              onChange={(e) => update('heightCm', e.target.value)}
            />
          </Field>
          <Field label="Weight (kg)">
            <input
              style={input} inputMode="decimal" value={draft.weightKg}
              onChange={(e) => update('weightKg', e.target.value)}
            />
          </Field>
        </div>
      );

    case 4:
      return (
        <ChoiceGroup name="Activity" options={ACTIVITY_OPTIONS} value={draft.activity} onChange={(v) => update('activity', v)} />
      );

    case 5:
      return (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.05 }}>
            {draft.usualSleepHours}
            <span style={{ fontSize: 16, fontWeight: 600, color: theme.muted, marginLeft: 8 }}>hours</span>
          </div>
          <input
            type="range"
            aria-label="Usual sleep in hours"
            min={LIMITS.sleep.min}
            max={LIMITS.sleep.max}
            step={LIMITS.sleep.step}
            value={draft.usualSleepHours}
            onChange={(e) => update('usualSleepHours', Number(e.target.value))}
            style={{ width: '100%', accentColor: theme.good }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: theme.muted }}>
            <span>{LIMITS.sleep.min} h</span>
            <span>{LIMITS.sleep.max} h</span>
          </div>
        </div>
      );

    case 6:
      return (
        <ChoiceGroup name="What makes you stop" options={OBSTACLE_OPTIONS} value={draft.obstacle} onChange={(v) => update('obstacle', v)} />
      );

    default:
      return null;
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: 6 }}>
      <span className="caps">{label}</span>
      {children}
    </label>
  );
}
