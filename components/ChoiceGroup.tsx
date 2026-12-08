import { theme } from './theme';

export type ChoiceOption<T extends string | number> = { value: T; label: string; hint?: string };

type Props<T extends string | number> = {
  name: string;               // accessible label for the group
  options: ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  columns?: number;           // 1 = stacked list, 3 = short number choices
};

// Single-choice buttons for onboarding questions. Renders only; the parent holds the value.
export default function ChoiceGroup<T extends string | number>({ name, options, value, onChange, columns = 1 }: Props<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={name}
      style={{ display: 'grid', gap: 8, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2,
              width: '100%', padding: '14px 16px', borderRadius: theme.radius,
              border: `1px solid ${on ? theme.good : theme.line}`,
              background: on ? theme.line : theme.card,
              color: theme.text, fontFamily: 'inherit', fontSize: 15, fontWeight: 600,
              textAlign: 'left', cursor: 'pointer',
            }}
          >
            <span>{o.label}</span>
            {o.hint && <span style={{ fontSize: 13, fontWeight: 400, color: theme.muted }}>{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
