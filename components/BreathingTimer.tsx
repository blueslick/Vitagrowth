'use client';
// 2-minute breathing timer (T24). Runs the clock and calls onComplete once; the screen does the saving.
import { useEffect, useRef, useState } from 'react';
import { theme } from './theme';

const IN_SECONDS = 4;
const OUT_SECONDS = 6;

type Props = { seconds?: number; onComplete: () => void };

export default function BreathingTimer({ seconds = 120, onComplete }: Props) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const done = elapsed >= seconds;
  const running = startedAt !== null && !done;

  // Latest callback without restarting the clock when the parent re-renders.
  const completeRef = useRef(onComplete);
  useEffect(() => { completeRef.current = onComplete; });

  // Time comes from the clock, not from counting ticks: background tabs slow intervals down.
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => {
      const next = Math.min(seconds, Math.floor((Date.now() - startedAt) / 1000));
      setElapsed(next);
      if (next >= seconds) {
        clearInterval(id);
        completeRef.current();
      }
    }, 250);
    return () => clearInterval(id);
  }, [startedAt, seconds]);

  const inhale = running && elapsed % (IN_SECONDS + OUT_SECONDS) < IN_SECONDS;
  const left = seconds - elapsed;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const word = done ? 'Done' : !running ? 'Ready' : inhale ? 'Breathe in' : 'Breathe out';

  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 16 }}>
      <div style={{ position: 'relative', width: 240, height: 240, display: 'grid', placeItems: 'center' }}>
        <div
          aria-hidden="true"
          className="motion-reduce:transition-none!"
          style={{
            position: 'absolute', inset: 0, borderRadius: '50%', background: theme.info, opacity: 0.25,
            transform: `scale(${inhale || done ? 1 : 0.55})`,
            transition: `transform ${inhale ? IN_SECONDS : OUT_SECONDS}s ease-in-out`,
          }}
        />
        <div aria-live="polite" style={{ position: 'relative', fontSize: 24, fontWeight: 800 }}>{word}</div>
      </div>

      <div role="timer" aria-label="Time left" style={{ fontSize: 40, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
        {clock}
      </div>

      {!done && (
        <button
          type="button"
          className={running ? 'btn-secondary' : 'btn-primary'}
          onClick={() => { setElapsed(0); setStartedAt(running ? null : Date.now()); }}
        >
          {running ? 'Stop' : 'Start'}
        </button>
      )}
    </div>
  );
}
