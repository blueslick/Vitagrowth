import type { CSSProperties } from 'react';
import Sprout from './Sprout';
import QuestCard from './QuestCard';
import { theme } from './theme';
import type { Plan, Quest } from '../lib/types';

type Props = { plan: Plan; quests: Quest[]; kgLost: number };

const MODE: Record<Plan['mode'], { label: string; hint: string }> = {
  deficit: { label: 'Calorie deficit', hint: 'A daily calorie target to lose weight' },
  maintain: { label: 'Maintain', hint: 'Keep your weight and build habits' },
  habits: { label: 'Habits first', hint: 'No weight-loss target. Focus on sleep, moving and logging' },
};

const chip: CSSProperties = {
  flex: 1, background: theme.card, borderRadius: theme.radius, padding: '12px 14px', minWidth: 0,
};

// The "Your plan" screen body. Shows the numbers the code computed; renders only.
export default function PlanSummary({ plan, quests, kgLost }: Props) {
  const mode = MODE[plan.mode];
  // kgLost comes from lib/rules expectedKgLost (the plan's real deficit, floor included); shown in deficit mode only.
  const kgChange = plan.mode === 'deficit' ? kgLost : null;
  return (
    <section style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Sprout readiness="medium" size={56} />
        <div>
          <div className="caps">Your plan</div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, lineHeight: 1.2 }}>Here is where to start</h1>
        </div>
      </div>

      <div style={{ background: theme.card, borderRadius: theme.radius, padding: 18 }}>
        <div className="caps">Calorie target</div>
        <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.05, marginTop: 4 }}>
          {plan.calorieTarget.toLocaleString('en-US')}
          <span style={{ fontSize: 16, fontWeight: 600, color: theme.muted, marginLeft: 8 }}>kcal a day</span>
        </div>
        {kgChange !== null && (
          <div style={{ fontSize: 14, color: theme.muted, marginTop: 6 }}>
            Expected change: about {kgChange} kg over {plan.days} days
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <div style={chip}>
          <div className="caps" style={{ color: theme.info }}>Sleep target</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>{plan.sleepTargetHours} h a night</div>
        </div>
        <div style={chip}>
          <div className="caps">Mode</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>{mode.label}</div>
          <div style={{ fontSize: 12, color: theme.muted, marginTop: 2 }}>{mode.hint}</div>
        </div>
      </div>

      <div>
        <div className="caps" style={{ marginBottom: 4 }}>First three quests</div>
        {quests.slice(0, 3).map((q) => (
          <QuestCard key={q.id} id={q.id} title={q.title} progress={0} target={q.target} unit={q.unit} showBar={false} />
        ))}
      </div>

      <p style={{ fontSize: 13, color: theme.muted, margin: 0 }}>
        This plan is a starting estimate from your answers. It is not medical advice. Talk to a doctor or
        dietitian before big changes to food or exercise, especially if you have a health condition.
      </p>
    </section>
  );
}
