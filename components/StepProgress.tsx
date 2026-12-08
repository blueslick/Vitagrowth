import { theme } from './theme';

type Props = { step: number; total: number };

// Onboarding progress: "Step 2 of 6" and a thin bar in the green accent.
export default function StepProgress({ step, total }: Props) {
  const pct = Math.round((step / total) * 100);
  return (
    <div>
      <div className="caps">Step {step} of {total}</div>
      <div
        role="progressbar"
        aria-label="Onboarding progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step}
        style={{ marginTop: 8, height: 6, borderRadius: 999, background: theme.line, overflow: 'hidden' }}
      >
        <div style={{ width: `${pct}%`, height: '100%', background: theme.good, borderRadius: 999, transition: 'width 200ms ease' }} />
      </div>
    </div>
  );
}
