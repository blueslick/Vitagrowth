'use client';

// Markup only. All state and store writes live in app/log/_logic/activity.ts.
import Link from 'next/link';
import { ACTIVITY_EFFORTS, ACTIVITY_KINDS, useActivityForm } from '../_logic/activity';

export default function ActivityPage() {
  const a = useActivityForm();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col gap-4 p-4 text-sm">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Log activity</h1>
        <Link href="/" className="underline">Cancel</Link>
      </header>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          a.confirm();
        }}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1">Type</legend>
          <div className="flex flex-wrap gap-2">
            {ACTIVITY_KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={a.kind === k.value}
                className={`rounded border px-3 py-2 ${a.kind === k.value ? 'bg-black text-white' : ''}`}
                onClick={() => a.setKind(k.value)}
              >
                {k.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1">
          <span>Minutes</span>
          <input
            className="rounded border p-2"
            inputMode="numeric"
            value={a.minutes}
            onChange={(e) => a.setMinutes(e.target.value)}
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1">Effort</legend>
          <div className="flex gap-2">
            {ACTIVITY_EFFORTS.map((ef) => (
              <button
                key={ef.value}
                type="button"
                aria-pressed={a.effort === ef.value}
                className={`flex-1 rounded border px-3 py-2 ${a.effort === ef.value ? 'bg-black text-white' : ''}`}
                onClick={() => a.setEffort(ef.value)}
              >
                {ef.label}
              </button>
            ))}
          </div>
        </fieldset>

        {a.notice && <p role="alert">{a.notice}</p>}

        <button type="submit" className="rounded bg-black px-4 py-3 text-white disabled:opacity-40" disabled={a.saving}>
          Confirm
        </button>
      </form>
    </main>
  );
}
