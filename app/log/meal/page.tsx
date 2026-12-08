'use client';

// Markup only. All state, API calls and store writes live in app/log/_logic/meal-scan.ts.
// Layout: camera-first capture, then a nutrition card with one big calorie number,
// a daily ring and three macro tiles. Colours come from the theme tokens in app/globals.css.
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useMealScan, type EstimateField } from '../_logic/meal-scan';
import { PORTIONS } from '@/lib/prompts';
import { entriesOn, useAppState } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import CalorieRing from '@/components/CalorieRing';

type MacroKey = Extract<EstimateField, 'protein_g' | 'carbs_g' | 'fat_g'>;
const MACROS: { key: MacroKey; label: string; color: string; kcalPerG: number }[] = [
  { key: 'protein_g', label: 'Protein', color: 'var(--low)', kcalPerG: 4 },
  { key: 'carbs_g', label: 'Carbs', color: 'var(--mid)', kcalPerG: 4 },
  { key: 'fat_g', label: 'Fat', color: 'var(--info)', kcalPerG: 9 },
];

const card = 'rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-5';
const caps = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]';
const field =
  'w-full rounded-[16px] border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] outline-none placeholder:text-[var(--muted)] focus-visible:border-[var(--good)] disabled:opacity-40';
const bigNumber =
  'w-full min-w-0 bg-transparent font-extrabold tabular-nums text-[var(--text)] outline-none focus-visible:underline decoration-[var(--good)] underline-offset-4';
const error = 'rounded-[16px] bg-[var(--bg)] px-4 py-3 text-sm font-semibold text-[var(--low)]';

// A name field that wraps onto more lines instead of scrolling sideways (a plain <input> cannot wrap).
// It grows with its text and stays a single logical line: Enter submits the form, or does nothing.
function WrapField({
  value,
  onChange,
  className,
  ariaLabel,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  className: string;
  ariaLabel?: string;
  placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useLayoutEffect(fit, [fit, value]);
  useEffect(() => {
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [fit]);
  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\s*\n+\s*/g, ' '))}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
      }}
      className={`block min-w-0 resize-none overflow-hidden break-words [overflow-wrap:anywhere] ${className}`}
    />
  );
}

function CameraIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c1 3.5-1.5 5.2-1.5 8 0 1.4 1 2.5 2.3 2.5 1.6 0 2.4-1.3 2.2-3 2.3 1.6 4 4.3 4 7.2C19 20.6 15.9 23 12 23s-7-2.4-7-6.3C5 11.5 10.5 8.6 12 2z" />
    </svg>
  );
}

function Header({ title }: { title: string }) {
  return (
    <header className="flex items-center justify-between pt-2">
      <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
      <Link
        href="/"
        aria-label="Cancel"
        className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-lg text-[var(--muted)]"
      >
        ×
      </Link>
    </header>
  );
}

export default function MealScanPage() {
  const m = useMealScan();
  const busy = m.phase === 'loading' || m.saving;
  const appState = useAppState();
  const dailyTarget = appState?.plan.calorieTarget ?? 0;
  const kcalNow = Number(m.draft.kcal) || 0;
  // The ring shows the day as it will be after this meal: already eaten today + this estimate.
  const kcalEarlier = appState
    ? entriesOn(appState, todayStr()).reduce((s, e) => (e.type === 'meal' ? s + e.data.kcal : s), 0)
    : 0;
  const kcalAfter = kcalEarlier + kcalNow;
  const left = dailyTarget - kcalAfter;
  // Share of this meal's calories from each macro, for the small bars.
  const macroKcal = MACROS.map((f) => (Number(m.draft[f.key]) || 0) * f.kcalPerG);
  const macroTotal = macroKcal.reduce((a, b) => a + b, 0);

  return (
    <main className="flex min-h-screen w-full flex-col gap-5 px-4 pb-6 text-sm">
      {(m.phase === 'input' || m.phase === 'loading') && (
        <>
          <Header title="Log a meal" />

          {/* Camera tile: the whole tile is the file picker. On phones it offers camera or library. */}
          <label
            className={`relative block w-full overflow-hidden rounded-[28px] border-2 ${
              m.photo
                ? 'flex min-h-48 items-center justify-center border-transparent'
                : 'aspect-[4/3] border-dashed border-[var(--line)]'
            } bg-[var(--card)] ${busy ? 'pointer-events-none' : 'cursor-pointer'}`}
          >
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => m.choosePhoto(e.target.files?.[0])}
              className="sr-only"
            />
            {m.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL preview
              <img src={m.photo.previewUrl} alt="Meal preview" className="max-h-[min(60vh,28rem)] w-full object-contain" />
            ) : (
              <span className="flex h-full flex-col items-center justify-center gap-3 text-[var(--muted)]">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-[var(--btn)] text-[var(--on-btn)]">
                  <CameraIcon />
                </span>
                <span className="text-base font-bold text-[var(--text)]">Snap your meal</span>
                <span className="text-xs">Take a photo or choose one</span>
              </span>
            )}
            {m.phase === 'loading' && (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 text-white backdrop-blur-[2px]">
                <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" />
                <span className="text-sm font-semibold">Reading your meal…</span>
              </span>
            )}
          </label>
          {m.photo && !busy && (
            <button type="button" onClick={m.removePhoto} className="-mt-3 self-center text-xs font-semibold text-[var(--muted)]">
              Remove photo
            </button>
          )}
          {m.photoError && <p role="alert" className={error}>{m.photoError}</p>}

          {/* Quick / Detailed segmented control */}
          <div role="group" aria-label="Scan type" className="grid grid-cols-2 rounded-full bg-[var(--card)] p-1">
            {(['quick', 'detailed'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={m.mode === mode}
                disabled={busy}
                onClick={() => m.setMode(mode)}
                className={`rounded-full py-2.5 text-sm font-bold transition-colors disabled:opacity-40 ${
                  m.mode === mode ? 'bg-[var(--btn)] text-[var(--on-btn)]' : 'text-[var(--muted)]'
                }`}
              >
                {mode === 'quick' ? 'Quick' : 'Detailed'}
              </button>
            ))}
          </div>

          {m.mode === 'detailed' && (
            <div className="flex flex-col gap-2">
              <span className={caps}>Portion</span>
              <div className="flex gap-2">
                {PORTIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={m.portion === p}
                    disabled={busy}
                    onClick={() => m.setPortion(p)}
                    className={`flex-1 rounded-full border py-2 text-sm font-semibold disabled:opacity-40 ${
                      m.portion === p
                        ? 'border-transparent bg-[var(--good)] text-[var(--on-good)]'
                        : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                    }`}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="flex flex-col gap-2">
            <span className={caps}>{m.mode === 'detailed' ? "What's in it?" : 'Or describe it'}</span>
            <textarea
              className={field}
              rows={m.mode === 'detailed' ? 3 : 2}
              value={m.text}
              disabled={busy}
              placeholder={
                m.mode === 'detailed'
                  ? 'e.g. 1 cup rice, fried chicken thigh, cooked in oil, iced milo'
                  : 'e.g. chicken rice with egg'
              }
              onChange={(e) => m.setText(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn-primary mt-1 py-4 text-base disabled:opacity-40"
            disabled={!m.canEstimate}
            onClick={m.submitEstimate}
          >
            {m.phase === 'loading' ? 'Estimating…' : 'Estimate calories'}
          </button>
          <button
            type="button"
            className="self-center text-sm font-semibold text-[var(--muted)] underline underline-offset-4 disabled:opacity-40"
            disabled={busy}
            onClick={() => m.openManual()}
          >
            Enter manually
          </button>
        </>
      )}

      {m.phase === 'not_food' && (
        <>
          <Header title="Log a meal" />
          <section role="status" className={`${card} flex flex-col items-center gap-4 py-10 text-center`}>
            <span className="text-4xl" aria-hidden="true">🤔</span>
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-extrabold">That doesn&apos;t look like food</h2>
              <p className="text-[var(--muted)]">Nothing was logged. Try another photo or describe the meal.</p>
            </div>
            <button type="button" className="btn-primary" onClick={m.tryAgain}>
              Try again
            </button>
          </section>
        </>
      )}

      {m.phase === 'estimate' && (
        <section aria-label="Estimate" className="flex flex-col gap-4">
          {m.photo ? (
            <div className="relative -mx-4 flex min-h-48 items-center justify-center overflow-hidden rounded-b-[32px] bg-[var(--card)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview */}
              <img src={m.photo.previewUrl} alt="Your meal" className="max-h-[min(55vh,26rem)] w-full object-contain" />
              <button
                type="button"
                onClick={m.tryAgain}
                aria-label="Scan again"
                className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-black/50 text-lg text-white backdrop-blur"
              >
                ←
              </button>
            </div>
          ) : (
            <Header title="Your meal" />
          )}

          <div className="flex flex-col gap-1">
            <span className={caps}>Estimate · tap any number to edit</span>
            <WrapField
              ariaLabel="Meal name"
              className="w-full bg-transparent text-[24px] font-extrabold leading-tight tracking-tight text-[var(--text)] outline-none focus-visible:underline decoration-[var(--good)] underline-offset-4"
              value={m.draft.name}
              onChange={(v) => m.updateDraft('name', v)}
            />
          </div>
          {m.notice && <p role="alert" className={error}>{m.notice}</p>}

          {/* T39: partly eaten meal. Two choices; the picked one fills the numbers below. */}
          {m.partial && (
            <div role="radiogroup" aria-label="Which portion did you eat?" className="flex flex-col gap-2">
              <span className={caps}>Looks like part of a meal · which did you eat?</span>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { key: 'plate', label: "What's on the plate", hint: `about ${Math.round(m.partial.portion * 100)}% of the meal`, n: m.partial.plate },
                    { key: 'full', label: 'Full meal', hint: 'before any was eaten', n: m.partial.full },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    role="radio"
                    aria-checked={m.serving === o.key}
                    onClick={() => m.chooseServing(o.key)}
                    className={`flex flex-col gap-1 rounded-[20px] border-2 p-3 text-left ${
                      m.serving === o.key ? 'border-[var(--good)] bg-[var(--card)]' : 'border-[var(--line)] bg-[var(--bg)]'
                    }`}
                  >
                    <span className="text-sm font-bold">{o.label}</span>
                    <span className="text-[11px] text-[var(--muted)]">{o.hint}</span>
                    <span className="mt-1 text-[22px] font-extrabold leading-none tabular-nums">
                      {o.n.kcal} <span className="text-xs font-semibold text-[var(--muted)]">kcal</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-[var(--muted)]">
                      P {o.n.protein_g} · C {o.n.carbs_g} · F {o.n.fat_g} g
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Calories: big number for this meal, ring for the day after it */}
          <div className={`${card} flex items-center gap-4`}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[var(--hot)]">
                <FlameIcon />
                <span className={caps}>Calories</span>
              </span>
              <input
                aria-label="Calories for this meal"
                inputMode="numeric"
                className={`${bigNumber} text-[44px] leading-none`}
                value={m.draft.kcal}
                onChange={(e) => m.updateDraft('kcal', e.target.value)}
              />
              {appState && (
                <span className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">
                  {left >= 0 ? (
                    <>
                      <b className="text-[var(--text)]">{left.toLocaleString()}</b> left today after this
                    </>
                  ) : (
                    <>
                      <b className="text-[var(--low)]">{(-left).toLocaleString()}</b> over today&apos;s target
                    </>
                  )}
                </span>
              )}
            </div>
            {appState && <CalorieRing eaten={kcalAfter} target={dailyTarget} size={104} />}
          </div>

          {/* Macro tiles */}
          <div className="grid grid-cols-3 gap-3">
            {MACROS.map((f, i) => {
              const share = macroTotal > 0 ? Math.round((macroKcal[i] / macroTotal) * 100) : 0;
              return (
                <div key={f.key} className="flex flex-col gap-2 rounded-[20px] border border-[var(--line)] bg-[var(--card)] p-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: f.color }} />
                    <span className="text-xs font-semibold text-[var(--muted)]">{f.label}</span>
                  </span>
                  <span className="flex items-baseline gap-0.5">
                    <input
                      aria-label={`${f.label} in grams`}
                      inputMode="numeric"
                      className={`${bigNumber} text-[24px] leading-none`}
                      value={m.draft[f.key]}
                      onChange={(e) => m.updateDraft(f.key, e.target.value)}
                    />
                    <span className="text-xs font-semibold text-[var(--muted)]">g</span>
                  </span>
                  <span className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
                    <span
                      className="block h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${share}%`, background: f.color }}
                    />
                  </span>
                </div>
              );
            })}
          </div>

          {/* T40: ingredient breakdown. Display only, collapsed by default, never saved. */}
          {m.ingredients.length > 0 && (
            <details className="rounded-[20px] border border-[var(--line)] bg-[var(--card)] px-4 py-3">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-bold">
                What&apos;s in it
                <span className="text-xs font-semibold text-[var(--muted)]">{m.ingredients.length} items</span>
              </summary>
              {m.partial && <p className="mt-2 text-[11px] text-[var(--muted)]">Based on what&apos;s on the plate.</p>}
              <ul className="mt-3 flex flex-col gap-3">
                {m.ingredients.map((i, idx) => (
                  <li key={`${i.name}-${idx}`} className="flex items-start justify-between gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{i.name}</span>
                      <span className="block text-[11px] tabular-nums text-[var(--muted)]">
                        {i.amount ? `${i.amount} · ` : ''}P {i.protein_g} · C {i.carbs_g} · F {i.fat_g} g
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">{i.kcal} kcal</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <button
            type="button"
            className="btn-primary mt-1 py-4 text-base disabled:opacity-40"
            disabled={m.saving}
            onClick={m.confirmEstimate}
          >
            {m.saving ? 'Saving…' : 'Log this meal'}
          </button>
          <button type="button" className="self-center text-sm font-semibold text-[var(--muted)]" onClick={m.tryAgain}>
            Scan again
          </button>
        </section>
      )}

      {m.phase === 'manual' && (
        <>
          <Header title="Enter the meal" />
          <form
            className={`${card} flex flex-col gap-4`}
            onSubmit={(e) => {
              e.preventDefault();
              m.confirmManual();
            }}
          >
            {m.notice && <p role="alert" className={error}>{m.notice}</p>}
            <label className="flex flex-col gap-2">
              <span className={caps}>Name</span>
              <WrapField
                className={field}
                value={m.manual.name}
                placeholder="e.g. chicken rice"
                onChange={(v) => m.updateManual('name', v)}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className={caps}>Calories (kcal)</span>
              <input
                className={field}
                inputMode="numeric"
                value={m.manual.kcal}
                placeholder="e.g. 600"
                onChange={(e) => m.updateManual('kcal', e.target.value)}
              />
            </label>
            <button type="submit" className="btn-primary py-4 text-base disabled:opacity-40" disabled={m.saving}>
              {m.saving ? 'Saving…' : 'Save meal'}
            </button>
            <button type="button" className="self-center text-sm font-semibold text-[var(--muted)]" onClick={m.tryAgain}>
              Scan again
            </button>
          </form>
        </>
      )}
    </main>
  );
}
