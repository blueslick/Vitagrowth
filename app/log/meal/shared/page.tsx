'use client';

// Shared dishes (T41, Dan). Markup only: state and store writes live in app/log/_logic/use-shared-dishes.ts,
// and every portion and total comes from app/log/_logic/shared-dishes.ts (code decides the numbers).
// Colours come from the theme tokens in app/globals.css.
import Link from 'next/link';
import { MAX_DISHES, MAX_PHOTOS, useSharedDishes } from '../../_logic/use-shared-dishes';
import {
  MAX_PEOPLE,
  MEAL_SHARE_OF_REMAINING,
  formatPortion,
  portionsDiffer,
  scaleDish,
} from '../../_logic/shared-dishes';
import CalorieRing from '@/components/CalorieRing';

const card = 'rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-5';
const caps = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]';
const field =
  'w-full rounded-[16px] border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] outline-none placeholder:text-[var(--muted)] focus-visible:border-[var(--good)] disabled:opacity-40';
const error = 'rounded-[16px] bg-[var(--bg)] px-4 py-3 text-sm font-semibold text-[var(--low)]';
const round =
  'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-xl font-bold text-[var(--text)] disabled:opacity-30';

const MACROS = [
  { key: 'protein_g', label: 'Protein', color: 'var(--low)' },
  { key: 'carbs_g', label: 'Carbs', color: 'var(--mid)' },
  { key: 'fat_g', label: 'Fat', color: 'var(--info)' },
] as const;

function CameraIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}

function Header({ title }: { title: string }) {
  return (
    <header className="flex items-center justify-between pt-2">
      <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
      <Link
        href="/log/meal"
        aria-label="Back to Log a meal"
        className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-lg text-[var(--muted)]"
      >
        ×
      </Link>
    </header>
  );
}

export default function SharedDishesPage() {
  const s = useSharedDishes();
  const busy = s.phase === 'loading' || s.saving;
  const left = s.target - s.eatenToday - s.totals.kcal;
  const changed = portionsDiffer(s.portions, s.recommended);

  return (
    <main className="flex min-h-screen w-full flex-col gap-5 px-4 pb-6 text-sm">
      {(s.phase === 'input' || s.phase === 'loading') && (
        <>
          <Header title="Shared dishes" />
          <p className="text-[var(--muted)]">
            Add a photo of each dish on the table. We estimate every whole dish, then suggest your share of it.
          </p>

          {/* Up to four photo tiles; the last tile is the picker while there is room. */}
          <div className="grid grid-cols-2 gap-3">
            {s.photos.map((p, i) => (
              <div key={i} className="relative aspect-square overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--card)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview */}
                <img src={p.previewUrl} alt={`Dish photo ${i + 1}`} className="h-full w-full object-cover" />
                {!busy && (
                  <button
                    type="button"
                    onClick={() => s.removePhoto(i)}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-lg text-white backdrop-blur"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            {s.photos.length < MAX_PHOTOS && (
              <label
                className={`relative grid aspect-square place-items-center rounded-[24px] border-2 border-dashed border-[var(--line)] bg-[var(--card)] ${
                  busy ? 'pointer-events-none opacity-40' : 'cursor-pointer'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={busy}
                  onChange={(e) => {
                    void s.addPhotos(e.target.files);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
                <span className="flex flex-col items-center gap-2 text-[var(--muted)]">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--btn)] text-[var(--on-btn)]">
                    <CameraIcon />
                  </span>
                  <span className="text-sm font-bold text-[var(--text)]">
                    {s.photos.length === 0 ? 'Add photos' : 'Add another'}
                  </span>
                  <span className="text-xs">{s.photos.length} of {MAX_PHOTOS}</span>
                </span>
              </label>
            )}
          </div>
          {s.photoError && <p role="alert" className={error}>{s.photoError}</p>}

          <label className="flex flex-col gap-2">
            <span className={caps}>Note (optional)</span>
            <textarea
              className={field}
              rows={3}
              value={s.text}
              disabled={busy}
              placeholder="e.g. 4 people sharing"
              onChange={(e) => s.setText(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn-primary mt-1 py-4 text-base disabled:opacity-40"
            disabled={!s.canAnalyse}
            onClick={s.analyse}
          >
            {s.phase === 'loading' ? 'Reading the table…' : 'Analyse'}
          </button>
          {!s.canAnalyse && s.phase === 'input' && (
            <p className="-mt-3 text-center text-xs text-[var(--muted)]">Add a photo, or describe the table in the note.</p>
          )}
          {s.phase === 'loading' && (
            <p role="status" className="-mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-[var(--muted)]">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--good)]" />
              This can take a few seconds
            </p>
          )}
          <button
            type="button"
            className="self-center text-sm font-semibold text-[var(--muted)] underline underline-offset-4 disabled:opacity-40"
            disabled={busy}
            onClick={() => s.openManual()}
          >
            Add the dishes myself
          </button>
        </>
      )}

      {s.phase === 'not_food' && (
        <>
          <Header title="Shared dishes" />
          <section role="status" className={`${card} flex flex-col items-center gap-4 py-10 text-center`}>
            <span className="text-4xl" aria-hidden="true">🤔</span>
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-extrabold">That doesn&apos;t look like food</h2>
              <p className="text-[var(--muted)]">Nothing was logged. Try other photos or describe the table.</p>
            </div>
            <button type="button" className="btn-primary" onClick={s.tryAgain}>Try again</button>
          </section>
        </>
      )}

      {s.phase === 'review' && (
        <>
          <Header title="Your share" />
          {s.notice && <p role="alert" className={error}>{s.notice}</p>}

          {/* The rule, in one sentence */}
          <p className="text-[var(--muted)]">
            We start with an equal share for {s.people} {s.people === 1 ? 'person' : 'people'}, then trim every dish
            so this meal stays within about {Math.round(MEAL_SHARE_OF_REMAINING * 100)}% of the{' '}
            {s.remaining.toLocaleString()} kcal you have left today.
          </p>

          <div className={`${card} flex items-center justify-between gap-3 py-3`}>
            <span className="flex flex-col">
              <span className={caps}>People sharing</span>
              <span className="text-xs text-[var(--muted)]">Change it if we guessed wrong</span>
            </span>
            <span className="flex items-center gap-3">
              <button type="button" className={round} aria-label="Fewer people" disabled={s.people <= 1 || s.saving} onClick={() => s.setPeople(s.people - 1)}>−</button>
              <span aria-live="polite" className="w-6 text-center text-xl font-extrabold tabular-nums">{s.people}</span>
              <button type="button" className={round} aria-label="More people" disabled={s.people >= MAX_PEOPLE || s.saving} onClick={() => s.setPeople(s.people + 1)}>+</button>
            </span>
          </div>

          {s.dishes.length === 0 && (
            <p className={`${card} text-center text-[var(--muted)]`}>No dishes yet. Add them below.</p>
          )}

          <ul className="flex flex-col gap-3">
            {s.dishes.map((dish, i) => {
              const portion = s.portions[i] ?? 0;
              const part = scaleDish(dish, portion);
              return (
                <li key={`${dish.name}-${i}`} className={`${card} flex flex-col gap-3 p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="break-words text-base font-extrabold leading-tight">{dish.name}</span>
                      <span className="text-xs text-[var(--muted)]">
                        Whole dish: {dish.kcal.toLocaleString()} kcal
                        {dish.confidence === 'low' && ' · rough guess'}
                        {dish.manual && ' · entered by you'}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${dish.name}`}
                      disabled={s.saving}
                      onClick={() => s.removeDish(i)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg text-[var(--muted)] disabled:opacity-30"
                    >
                      ×
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button type="button" className={round} aria-label={`Less of ${dish.name}`} disabled={portion <= 0 || s.saving} onClick={() => s.stepDish(i, -1)}>−</button>
                      <span aria-live="polite" className="min-w-[4.5rem] text-center">
                        <span className="block text-xl font-extrabold tabular-nums">{portion === 0 ? 'Skip' : formatPortion(portion)}</span>
                        <span className="block text-[11px] text-[var(--muted)]">{portion === 0 ? 'not eating it' : portion === 1 ? 'whole dish' : 'of the dish'}</span>
                      </span>
                      <button type="button" className={round} aria-label={`More of ${dish.name}`} disabled={portion >= 1 || s.saving} onClick={() => s.stepDish(i, 1)}>+</button>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-2xl font-extrabold tabular-nums">{part.kcal.toLocaleString()}</span>
                      <span className="text-[11px] text-[var(--muted)]">kcal</span>
                    </div>
                  </div>
                  {!dish.manual && (
                    <span className="text-xs text-[var(--muted)]">
                      Protein {part.protein_g} g · Carbs {part.carbs_g} g · Fat {part.fat_g} g
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Add a dish by hand: name and calories only */}
          {s.dishes.length < MAX_DISHES && (
            <form
              className={`${card} flex flex-col gap-3 p-4`}
              onSubmit={(e) => {
                e.preventDefault();
                s.addManualDish();
              }}
            >
              <span className={caps}>Add a dish</span>
              <div className="flex gap-2">
                <input
                  aria-label="Dish name"
                  className={`${field} min-w-0 flex-1`}
                  value={s.manual.name}
                  placeholder="Dish name"
                  disabled={s.saving}
                  onChange={(e) => s.updateManual('name', e.target.value)}
                />
                <input
                  aria-label="Calories for the whole dish"
                  className={`${field} w-24 shrink-0`}
                  inputMode="numeric"
                  value={s.manual.kcal}
                  placeholder="kcal"
                  disabled={s.saving}
                  onChange={(e) => s.updateManual('kcal', e.target.value)}
                />
              </div>
              <button type="submit" className="btn-secondary py-3 text-sm disabled:opacity-40" disabled={s.saving}>
                Add dish
              </button>
              <span className="text-xs text-[var(--muted)]">Enter the calories for the whole dish. We work out your share.</span>
            </form>
          )}

          {/* Totals for the chosen portions */}
          <div className={`${card} flex flex-col gap-4`}>
            <div className="flex items-center gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={caps}>Your meal</span>
                <span className="text-[44px] font-extrabold leading-none tabular-nums" aria-label={`${s.totals.kcal} calories`}>
                  {s.totals.kcal.toLocaleString()}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {left >= 0 ? (
                    <><b className="text-[var(--text)]">{left.toLocaleString()}</b> left today after this</>
                  ) : (
                    <><b className="text-[var(--low)]">{(-left).toLocaleString()}</b> over today&apos;s target</>
                  )}
                </span>
              </div>
              <CalorieRing eaten={s.eatenToday + s.totals.kcal} target={s.target} size={96} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {MACROS.map((m) => (
                <div key={m.key} className="flex flex-col gap-1 rounded-[16px] bg-[var(--bg)] p-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
                    <span className="text-xs font-semibold text-[var(--muted)]">{m.label}</span>
                  </span>
                  <span className="text-xl font-extrabold tabular-nums">{s.totals[m.key]}<span className="text-xs font-semibold text-[var(--muted)]"> g</span></span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn-primary mt-1 py-4 text-base disabled:opacity-40"
            disabled={busy || s.dishes.length === 0 || s.totals.kcal <= 0}
            onClick={s.confirm}
          >
            {s.saving ? 'Saving…' : 'Log this meal'}
          </button>
          <button
            type="button"
            className="btn-secondary py-3 text-sm disabled:opacity-40"
            disabled={busy || !changed}
            onClick={s.recalculate}
          >
            Recalculate (back to the suggested shares)
          </button>
          <button type="button" className="self-center text-sm font-semibold text-[var(--muted)]" onClick={s.tryAgain}>
            Start over
          </button>
        </>
      )}
    </main>
  );
}
