'use client';

// "Several things" (T44) with shared-dish portions (T41), Dan. Markup only: state and store writes live in
// app/log/_logic/use-shared-dishes.ts, and every sum, share and portion comes from app/log/_logic/shared-dishes.ts
// (code decides the numbers). Colours come from the theme tokens in app/globals.css.
import Link from 'next/link';
import { MAX_ITEMS, MAX_PHOTOS, isKcalValid, useSharedDishes } from '../../_logic/use-shared-dishes';
import { MAX_PEOPLE, MEAL_SHARE_OF_REMAINING, MEAL_SLOTS, formatPortion } from '../../_logic/shared-dishes';

const card = 'rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-5';
const caps = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]';
const field =
  'w-full rounded-[16px] border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] outline-none placeholder:text-[var(--muted)] focus-visible:border-[var(--good)] disabled:opacity-40';
const error = 'rounded-[16px] bg-[var(--bg)] px-4 py-3 text-sm font-semibold text-[var(--low)]';
const round =
  'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-xl font-bold text-[var(--text)] disabled:opacity-30';

// One theme colour per item, used for its bar segment and its card edge.
const ITEM_COLORS = ['var(--good)', 'var(--hot)', 'var(--info)', 'var(--mid)', 'var(--low)'];
const colorOf = (n: number) => ITEM_COLORS[n % ITEM_COLORS.length];
const PORTION_CHIPS = [0.25, 0.5, 0.75, 1];

const MACROS = [
  { key: 'protein_g', label: 'Protein' },
  { key: 'carbs_g', label: 'Carbs' },
  { key: 'fat_g', label: 'Fat' },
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

export default function SeveralThingsPage() {
  const s = useSharedDishes();
  const busy = s.phase === 'loading' || s.saving;
  const afterToday = s.eatenToday + s.totals.kcal;
  const left = s.target - afterToday;
  const todayPct = s.target > 0 ? Math.min(100, Math.round((afterToday / s.target) * 100)) : 0;
  const mealKcal = s.totals.kcal;

  return (
    <main className="flex min-h-screen w-full flex-col gap-5 px-4 pb-6 text-sm">
      {(s.phase === 'input' || s.phase === 'loading') && (
        <>
          <Header title="Several things" />
          <p className="text-[var(--muted)]">
            Add a photo of each food or drink you had (up to {MAX_PHOTOS}). We estimate each one, then add them up.
          </p>

          {/* Up to four photo tiles; the last tile is the picker while there is room. */}
          <div className="grid grid-cols-2 gap-3">
            {s.photos.map((p, i) => (
              <div key={i} className="relative aspect-square overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--card)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview */}
                <img src={p.previewUrl} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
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
              placeholder="e.g. iced milo, less sugar"
              onChange={(e) => s.setText(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn-primary mt-1 py-4 text-base disabled:opacity-40"
            disabled={!s.canAnalyse}
            onClick={s.analyse}
          >
            {s.phase === 'loading' ? 'Reading your photos…' : 'Analyse'}
          </button>
          {!s.canAnalyse && s.phase === 'input' && (
            <p className="-mt-3 text-center text-xs text-[var(--muted)]">Add a photo, or describe what you had in the note.</p>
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
            Add them myself
          </button>
        </>
      )}

      {s.phase === 'not_food' && (
        <>
          <Header title="Several things" />
          <section role="status" className={`${card} flex flex-col items-center gap-4 py-10 text-center`}>
            <span className="text-4xl" aria-hidden="true">🤔</span>
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-extrabold">That doesn&apos;t look like food</h2>
              <p className="text-[var(--muted)]">Nothing was logged. Try other photos or describe what you had.</p>
            </div>
            <button type="button" className="btn-primary" onClick={s.tryAgain}>Try again</button>
          </section>
        </>
      )}

      {s.phase === 'review' && (
        <>
          <Header title="Your meal" />
          {s.notice && <p role="alert" className={error}>{s.notice}</p>}

          {/* OVERALL: totals, one bar segment per item, and what this adds to today */}
          <section aria-label="Overall" className={`${card} flex flex-col gap-4`}>
            <div className="flex items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className={caps}>This meal · {s.items.length} {s.items.length === 1 ? 'item' : 'items'}</span>
                <span className="flex items-baseline gap-1.5">
                  <span data-testid="meal-kcal" className="text-[48px] font-extrabold leading-none tabular-nums">{mealKcal.toLocaleString()}</span>
                  <span className="text-sm font-semibold text-[var(--muted)]">kcal</span>
                </span>
              </div>
            </div>

            <div
              role="img"
              aria-label={`Share of this meal by item: ${s.items.map((i, n) => `${i.name} ${s.parts[n].kcal} kcal`).join(', ')}`}
              className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full bg-[var(--line)]"
            >
              {s.items.map((item, n) =>
                s.parts[n].kcal > 0 && mealKcal > 0 ? (
                  <span
                    key={item.id}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-500"
                    style={{ width: `${(s.parts[n].kcal / mealKcal) * 100}%`, background: colorOf(n) }}
                  />
                ) : null,
              )}
            </div>
            <ul className="-mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {s.items.map((item, n) => (
                <li key={item.id} className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--muted)]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(n) }} />
                  <span className="truncate">{item.name}</span>
                  <b className="text-[var(--text)]">{mealKcal > 0 ? Math.round((s.parts[n].kcal / mealKcal) * 100) : 0}%</b>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-3 gap-3">
              {MACROS.map((m) => (
                <div key={m.key} className="flex flex-col gap-0.5 rounded-[16px] bg-[var(--bg)] p-3">
                  <span className="text-xs font-semibold text-[var(--muted)]">{m.label}</span>
                  <span className="text-xl font-extrabold tabular-nums">
                    {s.totals[m.key]}<span className="text-xs font-semibold text-[var(--muted)]"> g</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-4">
              <span className={caps}>Today</span>
              <span data-testid="today-line" className="text-sm text-[var(--muted)]">
                <b className="text-[var(--text)]">{s.eatenToday.toLocaleString()}</b> so far{' '}
                + <b className="text-[var(--text)]">{mealKcal.toLocaleString()}</b> this meal{' '}
                = <b className="text-[var(--text)]">{afterToday.toLocaleString()}</b> of{' '}
                <b className="text-[var(--text)]">{s.target.toLocaleString()}</b> kcal
              </span>
              <span className="h-2 w-full overflow-hidden rounded-full bg-[var(--line)]">
                <span
                  className="block h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${todayPct}%`, background: left >= 0 ? 'var(--good)' : 'var(--low)' }}
                />
              </span>
              <span className="text-xs text-[var(--muted)]">
                {left >= 0 ? (
                  <><b className="text-[var(--text)]">{left.toLocaleString()}</b> left after this meal</>
                ) : (
                  <><b className="text-[var(--low)]">{(-left).toLocaleString()}</b> over today&apos;s target</>
                )}
              </span>
            </div>
          </section>

          {/* Meal time: saved as a prefix on each item's name */}
          <div className="flex flex-col gap-2">
            <span className={caps}>Meal time</span>
            <div role="group" aria-label="Meal time" className="grid grid-cols-4 gap-2">
              {MEAL_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={s.slot === slot}
                  disabled={s.saving}
                  onClick={() => s.setSlot(slot)}
                  className={`rounded-full border py-2.5 text-xs font-bold disabled:opacity-40 ${
                    s.slot === slot
                      ? 'border-transparent bg-[var(--good)] text-[var(--on-good)]'
                      : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {s.items.length === 0 && (
            <p className={`${card} text-center text-[var(--muted)]`}>Nothing here yet. Add what you had below.</p>
          )}

          {/* One collapsible card per item, same colour as its bar segment */}
          <ul className="flex flex-col gap-3">
            {s.items.map((item, n) => {
              const part = s.parts[n];
              const portion = s.portions[n];
              const rec = s.recommended.get(item.id);
              return (
                <li key={item.id}>
                  <details className="group overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--card)]">
                    <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                      <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: colorOf(n) }} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-base font-extrabold leading-tight">{item.name}</span>
                        <span className="text-xs text-[var(--muted)]">
                          {item.shared ? `${portion === 1 ? 'Whole' : formatPortion(portion)} of a shared dish` : 'Whole item'}
                          {item.confidence === 'low' && ' · rough guess'}
                        </span>
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="text-xl font-extrabold tabular-nums">{part.kcal.toLocaleString()}</span>
                        <span className="text-[11px] text-[var(--muted)]">kcal</span>
                      </span>
                      <span aria-hidden="true" className="text-[var(--muted)] transition-transform group-open:rotate-180">⌄</span>
                    </summary>

                    <div className="flex flex-col gap-4 border-t border-[var(--line)] p-4">
                      <span className="text-xs text-[var(--muted)]">
                        Protein {part.protein_g} g · Carbs {part.carbs_g} g · Fat {part.fat_g} g
                        {item.manual && ' · entered by you'}
                      </span>
                      {item.ingredients && item.ingredients.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                          <span className={caps}>Ingredients</span>
                          <ul className="flex flex-wrap gap-1.5">
                            {item.ingredients.map((ing) => (
                              <li key={ing} className="rounded-full bg-[var(--bg)] px-3 py-1 text-xs font-semibold text-[var(--text)]">{ing}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <label className="flex flex-col gap-2">
                        <span className={caps}>Calories for the whole item</span>
                        <input
                          aria-label={`Calories for ${item.name}`}
                          inputMode="numeric"
                          className={`${field} ${isKcalValid(item) ? '' : 'border-[var(--low)]'}`}
                          value={item.kcalText}
                          disabled={s.saving}
                          onChange={(e) => s.setItemKcal(item.id, e.target.value)}
                        />
                      </label>

                      {/* Shared? Only a portion of a shared dish is eaten; code suggests the portion. */}
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex flex-col">
                          <span className="font-bold">Shared dish?</span>
                          <span className="text-xs text-[var(--muted)]">Several people eating from it</span>
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.shared}
                          aria-label={`${item.name} is a shared dish`}
                          disabled={s.saving}
                          onClick={() => s.toggleShared(item.id)}
                          className={`relative h-8 w-14 shrink-0 rounded-full border transition-colors disabled:opacity-40 ${
                            item.shared ? 'border-transparent bg-[var(--good)]' : 'border-[var(--line)] bg-[var(--bg)]'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 h-6 w-6 rounded-full bg-[var(--card)] shadow transition-all ${
                              item.shared ? 'left-[calc(100%-1.625rem)]' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      {item.shared && (
                        <div className="flex flex-col gap-3 rounded-[16px] bg-[var(--bg)] p-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-semibold">People sharing</span>
                            <span className="flex items-center gap-3">
                              <button type="button" className={round} aria-label="Fewer people" disabled={s.people <= 1 || s.saving} onClick={() => s.setPeople(s.people - 1)}>−</button>
                              <span aria-live="polite" className="w-6 text-center text-xl font-extrabold tabular-nums">{s.people}</span>
                              <button type="button" className={round} aria-label="More people" disabled={s.people >= MAX_PEOPLE || s.saving} onClick={() => s.setPeople(s.people + 1)}>+</button>
                            </span>
                          </div>
                          <div role="group" aria-label={`Your portion of ${item.name}`} className="grid grid-cols-4 gap-2">
                            {PORTION_CHIPS.map((p) => (
                              <button
                                key={p}
                                type="button"
                                aria-pressed={portion === p}
                                disabled={s.saving}
                                onClick={() => s.setPortion(item.id, p)}
                                className={`rounded-full border py-2.5 text-sm font-bold disabled:opacity-40 ${
                                  portion === p
                                    ? 'border-transparent bg-[var(--good)] text-[var(--on-good)]'
                                    : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                                }`}
                              >
                                {p === 1 ? 'All' : formatPortion(p)}
                                {rec === p && <span className="block text-[10px] font-semibold opacity-80">suggested</span>}
                              </button>
                            ))}
                          </div>
                          <p className="text-xs text-[var(--muted)]">
                            We start with an equal share for {s.people} {s.people === 1 ? 'person' : 'people'}, then trim it
                            so this meal stays within about {Math.round(MEAL_SHARE_OF_REMAINING * 100)}% of the{' '}
                            {s.remaining.toLocaleString()} kcal you have left today.
                          </p>
                          <button
                            type="button"
                            className="btn-secondary py-2.5 text-xs disabled:opacity-40"
                            disabled={s.saving || !s.hasSharedChange}
                            onClick={s.recalculate}
                          >
                            Recalculate (back to the suggested portions)
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={s.saving}
                        onClick={() => s.removeItem(item.id)}
                        className="self-start text-sm font-semibold text-[var(--low)] disabled:opacity-40"
                      >
                        Remove {item.name}
                      </button>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>

          {/* Add an item by hand: name and calories only */}
          {s.items.length < MAX_ITEMS && (
            <form
              className={`${card} flex flex-col gap-3 p-4`}
              onSubmit={(e) => {
                e.preventDefault();
                s.addManualItem();
              }}
            >
              <span className={caps}>Add something else</span>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <input
                  aria-label="Item name"
                  className={`${field} min-w-0`}
                  value={s.manual.name}
                  placeholder="Name"
                  disabled={s.saving}
                  onChange={(e) => s.updateManual('name', e.target.value)}
                />
                <input
                  aria-label="Calories for the new item"
                  className={`${field} min-w-0`}
                  inputMode="numeric"
                  value={s.manual.kcal}
                  placeholder="kcal"
                  disabled={s.saving}
                  onChange={(e) => s.updateManual('kcal', e.target.value)}
                />
              </div>
              <button type="submit" className="btn-secondary py-3 text-sm disabled:opacity-40" disabled={s.saving}>
                Add item
              </button>
            </form>
          )}

          <button
            type="button"
            className="btn-primary mt-1 py-4 text-base disabled:opacity-40"
            disabled={busy || s.items.length === 0 || mealKcal <= 0}
            onClick={s.confirm}
          >
            {s.saving ? 'Saving…' : `Log ${s.items.length === 1 ? 'this meal' : `${s.items.length} items`}`}
          </button>
          <button type="button" className="self-center text-sm font-semibold text-[var(--muted)]" onClick={s.tryAgain}>
            Start over
          </button>
        </>
      )}
    </main>
  );
}
