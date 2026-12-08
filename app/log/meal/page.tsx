'use client';

// Markup only. All state, API calls and store writes live in app/log/_logic/meal-scan.ts.
import Link from 'next/link';
import { useMealScan, type EstimateField } from '../_logic/meal-scan';
import { PORTIONS } from '@/lib/prompts';

const MACRO_FIELDS: { key: EstimateField; label: string }[] = [
  { key: 'protein_g', label: 'Protein (g)' },
  { key: 'carbs_g', label: 'Carbs (g)' },
  { key: 'fat_g', label: 'Fat (g)' },
];

export default function MealScanPage() {
  const m = useMealScan();
  const busy = m.phase === 'loading' || m.saving;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col gap-4 p-4 text-sm">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Log a meal</h1>
        <Link href="/" className="underline">Cancel</Link>
      </header>

      {(m.phase === 'input' || m.phase === 'loading') && (
        <section className="flex flex-col gap-3">
          <div role="group" aria-label="Scan type" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={m.mode === 'quick'}
              disabled={busy}
              onClick={() => m.setMode('quick')}
              className={`rounded border px-4 py-2 disabled:opacity-40 ${m.mode === 'quick' ? 'bg-black text-white' : ''}`}
            >
              Quick
            </button>
            <button
              type="button"
              aria-pressed={m.mode === 'detailed'}
              disabled={busy}
              onClick={() => m.setMode('detailed')}
              className={`rounded border px-4 py-2 disabled:opacity-40 ${m.mode === 'detailed' ? 'bg-black text-white' : ''}`}
            >
              Detailed
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <span>Photo</span>
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => m.choosePhoto(e.target.files?.[0])}
            />
          </label>
          {m.photo && (
            <div className="flex flex-col gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview */}
              <img src={m.photo.previewUrl} alt="Meal preview" className="w-full rounded" />
              <button type="button" className="self-start underline" onClick={m.removePhoto} disabled={busy}>
                Remove photo
              </button>
            </div>
          )}
          {m.photoError && <p role="alert">{m.photoError}</p>}

          {m.mode === 'detailed' && (
            <div className="flex flex-col gap-1">
              <span>Portion</span>
              <div className="grid grid-cols-3 gap-2">
                {PORTIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={m.portion === p}
                    disabled={busy}
                    onClick={() => m.setPortion(p)}
                    className={`rounded border px-2 py-2 disabled:opacity-40 ${m.portion === p ? 'bg-black text-white' : ''}`}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1">
            <span>{m.mode === 'detailed' ? "What's in it?" : 'Or describe it'}</span>
            <textarea
              className="rounded border p-2"
              rows={3}
              value={m.text}
              disabled={busy}
              placeholder={m.mode === 'detailed' ? 'e.g. 1 cup rice, fried chicken thigh, cooked in oil, iced milo' : undefined}
              onChange={(e) => m.setText(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="rounded bg-black px-4 py-3 text-white disabled:opacity-40"
            disabled={!m.canEstimate}
            onClick={m.submitEstimate}
          >
            {m.phase === 'loading' ? 'Estimating…' : 'Estimate'}
          </button>
        </section>
      )}

      {m.phase === 'not_food' && (
        <section role="status" className="flex flex-col gap-3">
          <p>That doesn&apos;t look like food, so nothing was logged.</p>
          <button type="button" className="rounded border px-4 py-3" onClick={m.tryAgain}>
            Try again
          </button>
        </section>
      )}

      {m.phase === 'estimate' && (
        <section aria-label="Estimate" className="flex flex-col gap-3 rounded border p-3">
          <h2 className="font-semibold">Estimate</h2>
          <p className="text-xs text-gray-500">Check the numbers before you confirm.</p>
          {m.notice && <p role="alert">{m.notice}</p>}

          <label className="flex flex-col gap-1">
            <span>Name</span>
            <input
              className="rounded border p-2"
              value={m.draft.name}
              onChange={(e) => m.updateDraft('name', e.target.value)}
            />
          </label>

          {/* SHAURYA SWAP: calorie ring. Keep this input; the ring can show the kcal value beside it. */}
          <label className="flex flex-col gap-1">
            <span>Calories (kcal)</span>
            <input
              className="rounded border p-2"
              inputMode="numeric"
              value={m.draft.kcal}
              onChange={(e) => m.updateDraft('kcal', e.target.value)}
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            {MACRO_FIELDS.map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span>{f.label}</span>
                <input
                  className="rounded border p-2"
                  inputMode="numeric"
                  value={m.draft[f.key]}
                  onChange={(e) => m.updateDraft(f.key, e.target.value)}
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            className="rounded bg-black px-4 py-3 text-white disabled:opacity-40"
            disabled={m.saving}
            onClick={m.confirmEstimate}
          >
            Confirm
          </button>
          <button type="button" className="self-start underline" onClick={m.tryAgain}>
            Scan again
          </button>
        </section>
      )}

      {m.phase === 'manual' && (
        <form
          className="flex flex-col gap-3 rounded border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            m.confirmManual();
          }}
        >
          <h2 className="font-semibold">Enter the meal</h2>
          {m.notice && <p role="alert">{m.notice}</p>}

          <label className="flex flex-col gap-1">
            <span>Name</span>
            <input
              className="rounded border p-2"
              value={m.manual.name}
              onChange={(e) => m.updateManual('name', e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Calories (kcal)</span>
            <input
              className="rounded border p-2"
              inputMode="numeric"
              value={m.manual.kcal}
              onChange={(e) => m.updateManual('kcal', e.target.value)}
            />
          </label>

          <button type="submit" className="rounded bg-black px-4 py-3 text-white disabled:opacity-40" disabled={m.saving}>
            Save meal
          </button>
          <button type="button" className="self-start underline" onClick={m.tryAgain}>
            Scan again
          </button>
        </form>
      )}
    </main>
  );
}
