'use client';

// Markup only. All state and store writes live in app/log/_logic/activity.ts.
import Link from 'next/link';
import { ACTIVITY_EFFORTS, ACTIVITY_KINDS, SPORT_OPTIONS, SPORT_OTHER, useActivityForm } from '../_logic/activity';
import { MAX_SPORT_LENGTH } from '../_logic/limits';

// Styling only. Colours come from the theme tokens in app/globals.css.
const caps = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]';
const input =
  'w-full rounded-[14px] border border-[var(--line)] bg-[var(--card)] px-3 py-3 text-base text-[var(--text)] outline-none focus-visible:border-[var(--good)]';
const chip = (on: boolean) =>
  `rounded-full border px-4 py-2 font-semibold ${
    on
      ? 'border-transparent bg-[var(--btn)] text-[var(--on-btn)]'
      : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
  }`;

export default function ActivityPage() {
  const a = useActivityForm();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col gap-5 p-4 text-sm">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">Log activity</h1>
        <Link href="/" className="text-sm text-[var(--muted)] underline underline-offset-4">Cancel</Link>
      </header>

      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          a.confirm();
        }}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className={`${caps} mb-2`}>Type</legend>
          <div className="flex flex-wrap gap-2">
            {ACTIVITY_KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={a.kind === k.value}
                className={chip(a.kind === k.value)}
                onClick={() => a.setKind(k.value)}
              >
                {k.label}
              </button>
            ))}
          </div>
        </fieldset>

        {a.kind === 'other' && (
          <fieldset className="flex flex-col gap-2">
            <legend className={`${caps} mb-2`}>What sport?</legend>
            <div className="flex flex-wrap gap-2">
              {[...SPORT_OPTIONS, SPORT_OTHER].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={a.sportChoice === s}
                  className={chip(a.sportChoice === s)}
                  onClick={() => a.setSportChoice(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            {a.sportChoice === SPORT_OTHER && (
              <input
                className={input}
                aria-label="Sport name"
                placeholder="e.g. Pilates"
                maxLength={MAX_SPORT_LENGTH}
                value={a.sportText}
                onChange={(e) => a.setSportText(e.target.value)}
              />
            )}
          </fieldset>
        )}

        <label className="flex flex-col gap-1.5">
          <span className={caps}>Minutes</span>
          <input
            className={input}
            inputMode="numeric"
            value={a.minutes}
            onChange={(e) => a.setMinutes(e.target.value)}
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className={`${caps} mb-2`}>Effort</legend>
          <div className="grid grid-cols-3 gap-2">
            {ACTIVITY_EFFORTS.map((ef) => (
              <button
                key={ef.value}
                type="button"
                aria-pressed={a.effort === ef.value}
                className={chip(a.effort === ef.value)}
                onClick={() => a.setEffort(ef.value)}
              >
                {ef.label}
              </button>
            ))}
          </div>
        </fieldset>

        {a.notice && <p role="alert" className="text-sm font-semibold text-[var(--low)]">{a.notice}</p>}

        <button type="submit" className="btn-primary disabled:opacity-40" disabled={a.saving}>
          Confirm
        </button>
      </form>
    </main>
  );
}
