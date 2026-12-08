'use client';

// Markup only. All state, API calls and store writes live in app/log/_logic/meal-scan.ts.
import Link from 'next/link';
import { useMealScan, type EstimateField } from '../_logic/meal-scan';
import { PORTIONS } from '@/lib/prompts';
import { entriesOn, useAppState } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import CalorieRing from '@/components/CalorieRing';

const MACRO_FIELDS: { key: EstimateField; label: string }[] = [
  { key: 'protein_g', label: 'Protein (g)' },
  { key: 'carbs_g', label: 'Carbs (g)' },
  { key: 'fat_g', label: 'Fat (g)' },
];

// Styling only. Colours come from the theme tokens in app/globals.css.
const card = 'flex flex-col gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--card)] p-4';
const label = 'flex flex-col gap-1.5';
const caps = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]';
const input =
  'w-full rounded-[14px] border border-[var(--line)] bg-[var(--bg)] px-3 py-3 text-base text-[var(--text)] outline-none focus-visible:border-[var(--good)] disabled:opacity-40';
const chip = (on: boolean) =>
  `rounded-full border px-4 py-2 font-semibold disabled:opacity-40 ${
    on
      ? 'border-transparent bg-[var(--btn)] text-[var(--on-btn)]'
      : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
  }`;
const linkButton = 'self-start text-sm text-[var(--muted)] underline underline-offset-4';
const error = 'text-sm font-semibold text-[var(--low)]';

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

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col gap-5 p-4 text-sm">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">Log a meal</h1>
        <Link href="/" className="text-sm text-[var(--muted)] underline underline-offset-4">Cancel</Link>
      </header>

      {(m.phase === 'input' || m.phase === 'loading') && (
        <section className="flex flex-col gap-4">
          <div role="group" aria-label="Scan type" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={m.mode === 'quick'}
              disabled={busy}
              onClick={() => m.setMode('quick')}
              className={chip(m.mode === 'quick')}
            >
              Quick
            </button>
            <button
              type="button"
              aria-pressed={m.mode === 'detailed'}
              disabled={busy}
              onClick={() => m.setMode('detailed')}
              className={chip(m.mode === 'detailed')}
            >
              Detailed
            </button>
          </div>

          <label className={label}>
            <span className={caps}>Photo</span>
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => m.choosePhoto(e.target.files?.[0])}
              className="text-sm text-[var(--muted)] file:mr-3 file:rounded-full file:border file:border-[var(--line)] file:bg-[var(--card)] file:px-4 file:py-2 file:font-semibold file:text-[var(--text)]"
            />
          </label>
          {m.photo && (
            <div className="flex flex-col gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview */}
              <img src={m.photo.previewUrl} alt="Meal preview" className="w-full rounded-[14px]" />
              <button type="button" className={linkButton} onClick={m.removePhoto} disabled={busy}>
                Remove photo
              </button>
            </div>
          )}
          {m.photoError && <p role="alert" className={error}>{m.photoError}</p>}

          {m.mode === 'detailed' && (
            <div className="flex flex-col gap-2">
              <span className={caps}>Portion</span>
              <div className="grid grid-cols-3 gap-2">
                {PORTIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={m.portion === p}
                    disabled={busy}
                    onClick={() => m.setPortion(p)}
                    className={chip(m.portion === p)}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className={label}>
            <span className={caps}>{m.mode === 'detailed' ? "What's in it?" : 'Or describe it'}</span>
            <textarea
              className={input}
              rows={3}
              value={m.text}
              disabled={busy}
              placeholder={m.mode === 'detailed' ? 'e.g. 1 cup rice, fried chicken thigh, cooked in oil, iced milo' : undefined}
              onChange={(e) => m.setText(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn-primary disabled:opacity-40"
            disabled={!m.canEstimate}
            onClick={m.submitEstimate}
          >
            {m.phase === 'loading' ? 'Estimating…' : 'Estimate'}
          </button>
        </section>
      )}

      {m.phase === 'not_food' && (
        <section role="status" className={card}>
          <p>That doesn&apos;t look like food, so nothing was logged.</p>
          <button type="button" className="btn-secondary" onClick={m.tryAgain}>
            Try again
          </button>
        </section>
      )}

      {m.phase === 'estimate' && (
        <section aria-label="Estimate" className={card}>
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-bold">Estimate</h2>
            <p className="text-xs text-[var(--muted)]">Check the numbers before you confirm.</p>
          </div>
          {m.notice && <p role="alert" className={error}>{m.notice}</p>}

          <label className={label}>
            <span className={caps}>Name</span>
            <input
              className={input}
              value={m.draft.name}
              onChange={(e) => m.updateDraft('name', e.target.value)}
            />
          </label>

          <div className="flex items-end gap-3">
            {appState && <CalorieRing eaten={kcalAfter} target={dailyTarget} size={112} />}
            <label className={`${label} flex-1`}>
              <span className={caps}>This meal (kcal)</span>
              <input
                className={input}
                inputMode="numeric"
                value={m.draft.kcal}
                onChange={(e) => m.updateDraft('kcal', e.target.value)}
              />
              {appState && (
                <span className="text-xs text-[var(--muted)]">
                  {kcalEarlier.toLocaleString()} earlier today + this meal
                  {kcalAfter > dailyTarget ? ` · ${(kcalAfter - dailyTarget).toLocaleString()} over target` : ''}
                </span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MACRO_FIELDS.map((f) => (
              <label key={f.key} className={label}>
                <span className={caps}>{f.label}</span>
                <input
                  className={input}
                  inputMode="numeric"
                  value={m.draft[f.key]}
                  onChange={(e) => m.updateDraft(f.key, e.target.value)}
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            className="btn-primary disabled:opacity-40"
            disabled={m.saving}
            onClick={m.confirmEstimate}
          >
            Confirm
          </button>
          <button type="button" className={linkButton} onClick={m.tryAgain}>
            Scan again
          </button>
        </section>
      )}

      {m.phase === 'manual' && (
        <form
          className={card}
          onSubmit={(e) => {
            e.preventDefault();
            m.confirmManual();
          }}
        >
          <h2 className="text-base font-bold">Enter the meal</h2>
          {m.notice && <p role="alert" className={error}>{m.notice}</p>}

          <label className={label}>
            <span className={caps}>Name</span>
            <input
              className={input}
              value={m.manual.name}
              onChange={(e) => m.updateManual('name', e.target.value)}
            />
          </label>
          <label className={label}>
            <span className={caps}>Calories (kcal)</span>
            <input
              className={input}
              inputMode="numeric"
              value={m.manual.kcal}
              onChange={(e) => m.updateManual('kcal', e.target.value)}
            />
          </label>

          <button type="submit" className="btn-primary disabled:opacity-40" disabled={m.saving}>
            Save meal
          </button>
          <button type="button" className={linkButton} onClick={m.tryAgain}>
            Scan again
          </button>
        </form>
      )}
    </main>
  );
}
