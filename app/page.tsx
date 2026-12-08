'use client';
// Home screen (Track B, Keat). Reads the store, runs the rules, shows Shaurya's components.
// Numbers come from lib/rules via lib/store. The coach only writes words (app/api/coach).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CalorieRing, QuestCard, Sprout, StreakBar, theme, readinessColor, readinessLabel } from '@/components';
import {
  applyAdaptation, dayEndOn, endToday, getProgress, getState, planChangeText, questProgressOn, questsOn, readinessOn,
  resetDemo, setEndMessage, useAppState, useStoreReady,
} from '@/lib/store';
import { coachFallback } from '@/lib/prompts';
import { todayStr } from '@/lib/dates';
import type { Quest, Readiness } from '@/lib/types';
import { askCoach, readCachedMorning, writeCachedMorning } from './_home/coach';
import WeekStrip from './_home/WeekStrip';
import SquadCard from './_home/SquadCard';
import Brand from '@/components/Brand';
import BannerArt from '@/app/_profile/BannerArt';
import { equippedBanner } from '@/lib/rules/rewards';

const PRE_CHECKIN = "Good morning. Start with a quick check-in and I'll set today's quests.";

// Where each quest card goes. Mind on a low day goes to the breathing timer.
function questRoute(q: Quest): string {
  if (q.id === 'move') return '/log/activity';
  if (q.id === 'eat') return '/log/meal';
  return q.needsBreathing ? '/checkin/breathe' : '/checkin';
}

const linkBtn = (primary: boolean): React.CSSProperties => ({
  flex: 1, textAlign: 'center', padding: '12px 8px', borderRadius: 999, fontWeight: 700, fontSize: 14,
  background: primary ? theme.btn : theme.card,
  color: primary ? theme.onBtn : theme.text,
  border: primary ? 'none' : `1px solid ${theme.line}`,
});

export default function Home() {
  const router = useRouter();
  const state = useAppState();
  const ready = useStoreReady();
  const today = todayStr();
  const readiness: Readiness | null = state ? readinessOn(state, today) : null;

  // No profile after a reset: send the user to onboarding. Renders the loading state until then.
  useEffect(() => {
    if (ready && state === null) router.replace('/onboarding');
  }, [ready, state, router]);

  // T42: once per plan week, adjust the plan from the last 7 days of logs. Writes only when a week is newly reviewed.
  const hasState = state !== null;
  useEffect(() => {
    if (ready && hasState) applyAdaptation();
  }, [ready, hasState]);

  // Morning coach message: stored fallback first, then one call per date + readiness (cached for the tab session).
  const [morning, setMorning] = useState<{ key: string; text: string } | null>(null);
  useEffect(() => {
    if (!readiness || readCachedMorning(today, readiness)) return;   // cached: shown during render
    const key = `${today}:${readiness}`;
    const cur = getState();
    if (!cur) return;
    let live = true;
    askCoach('morning', {
      profile: cur.profile, readiness, quests: questsOn(cur, today), recentLog: cur.log.slice(-30),
      planChange: planChangeText(cur, today),   // words only: the coach may mention it, never set numbers
    }).then((m) => {
      if (!live || !m) return;   // failed or slow: the fallback stays on screen and nothing is cached
      setMorning({ key, text: m });
      writeCachedMorning(today, readiness, m);
    });
    return () => { live = false; };
  }, [today, readiness]);

  if (!state) return <main style={{ padding: 20, color: theme.muted }}>Loading…</main>;

  const p = getProgress(state);
  const quests = questsOn(state, today);
  const prog = questProgressOn(state, today);
  const target = state.plan.calorieTarget;
  const ui: Readiness = readiness ?? 'medium';
  const nextQuest = quests.find((q) => !p.questsDone.includes(q.id))?.id;
  const ended = dayEndOn(state, today);
  const banner = equippedBanner(p.level, state.banner);   // profile banner (T37): Seedling unless a higher one is equipped

  const coachText = readiness
    ? (morning?.key === `${today}:${readiness}`
        ? morning.text
        : readCachedMorning(today, readiness) ?? coachFallback('morning', readiness))
    : PRE_CHECKIN;

  // End day: records the result once for today, then asks the coach for the evening wrap.
  // The record is written first, so a double tap or reload cannot score the day twice.
  function onEndDay() {
    if (!readiness) return;   // no check-in today yet: the button is disabled, this is a guard
    const rec = endToday(coachFallback('evening', 'medium'));
    if (!rec) return;   // already ended today
    const cur = getState();
    if (!cur) return;
    askCoach('evening', {
      profile: cur.profile, readiness: readinessOn(cur, today) ?? 'medium',
      quests: questsOn(cur, today), recentLog: cur.log.slice(-30),
    }).then((m) => { if (m) setEndMessage(today, m); });
  }

  const accent = readiness ? readinessColor[readiness] : theme.good;

  // Reset demo wipes everything, then goes to onboarding as a brand-new user.
  function onReset() {
    resetDemo();
    router.replace('/onboarding');
  }

  return (
    <main data-wide className="grid content-start gap-4 p-4 lg:grid-cols-2 lg:gap-6 lg:pt-10">
      <div className="grid content-start gap-4">
        <header>
          <Brand />
          <h1 style={{ margin: '10px 0 0', fontSize: 28, fontWeight: 800 }}>Hi {state.profile.name}</h1>
        </header>

        <WeekStrip state={state} today={today} />

        {/* Hero: how today looks, what the coach says, and the one main action. */}
        <section aria-label="Coach" style={{
          background: theme.card, borderRadius: 20, border: `1px solid ${theme.line}`, borderTop: `4px solid ${accent}`,
          padding: 20, display: 'grid', justifyItems: 'center', textAlign: 'center', gap: 10,
        }}>
          {/* Thin strip of the equipped profile banner across the top of the hero (T37). */}
          <div aria-hidden="true" style={{ width: 'calc(100% + 40px)', height: 36, margin: '-20px -20px 0', overflow: 'hidden' }}>
            <BannerArt banner={banner} />
          </div>
          <Sprout readiness={ui} streak={p.streak} size={96} />
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: accent }}>
            {readiness ? readinessLabel[readiness] : 'How are you today?'}
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{coachText}</p>
          {readiness
            ? <Link href="/checkin" style={{ fontSize: 13, color: theme.muted, textDecoration: 'underline' }}>Update check-in</Link>
            : <Link href="/checkin" className="btn-primary" style={{ marginTop: 6 }}>Check in</Link>}
        </section>

        {/* Level and XP link to the profile, where the banners are (T37). */}
        <Link href="/profile" aria-label={`Level ${p.level}, ${p.xp} XP. Open your profile`} style={{ display: 'block', borderRadius: 20 }}>
          <StreakBar streak={p.streak} xp={p.xp} level={p.level} sleepHours={prog.sleepHours ?? undefined} />
        </Link>

        {state.squad && (
          <SquadCard squad={state.squad} state={state} youName={state.profile.name} streak={p.streak} today={today} />
        )}
      </div>

      <div className="grid content-start gap-4">
      <section aria-label="Quests">
        <div className="caps" style={{ marginBottom: 2 }}>Today&apos;s quests</div>
        {quests.map((q) => {
          const done = p.questsDone.includes(q.id);
          // Progress for the card. Done quests show their full target; mind counts only after a check-in (and breathing, if needed).
          const raw = q.id === 'move' ? prog.move : q.id === 'eat' ? prog.meals : (prog.checkin && !q.needsBreathing ? 1 : 0);
          return (
            <QuestCard
              key={q.id}
              id={q.id}
              title={q.title}
              progress={done ? q.target : raw}
              target={q.target}
              unit={q.unit}
              done={done}
              highlight={q.id === nextQuest}
              detail={q.needsBreathing && !done ? 'Breathe 2 min' : undefined}
              onClick={() => router.push(questRoute(q))}
            />
          );
        })}
      </section>

      <section aria-label="Calories" style={{ display: 'flex', alignItems: 'center', gap: 16, background: theme.card, borderRadius: theme.radius, padding: 14 }}>
        <CalorieRing eaten={p.kcalToday} target={target} size={120} />
        <div>
          <div style={{ fontWeight: 700 }}>Target {target.toLocaleString()} kcal</div>
          <div style={{ fontSize: 12, color: theme.muted }}>Logged today. Estimates only, not medical advice.</div>
        </div>
      </section>

      {/* End day needs today's check-in: without it the day cannot be scored, so the button waits. */}
      <div style={{ display: 'grid', gap: 6 }}>
        <button
          type="button"
          onClick={onEndDay}
          disabled={!!ended || !readiness}
          style={{
            ...linkBtn(false), flex: 'none', cursor: ended || !readiness ? 'default' : 'pointer', fontFamily: 'inherit',
            opacity: ended || !readiness ? 0.6 : 1,
          }}
        >
          {ended ? 'Day ended' : 'End day'}
        </button>
        {!ended && !readiness && (
          <span style={{ fontSize: 12, color: theme.muted }}>Check in first</span>
        )}
      </div>

      {ended && (
        <section aria-label="Evening wrap" style={{ background: theme.card, borderRadius: theme.radius, padding: '12px 14px', display: 'grid', gap: 4 }}>
          <div className="caps">Evening wrap · {ended.xp} XP earned today · {ended.streak}-day streak</div>
          <div style={{ lineHeight: 1.5 }}>{ended.message}</div>
        </section>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <div style={{ display: 'flex', gap: 16 }}>
          <Link href="/onboarding" style={{ fontSize: 12, color: theme.muted, textDecoration: 'underline' }}>Your plan</Link>
        </div>
        <button
          type="button"
          onClick={onReset}
          style={{ background: 'none', border: 0, color: theme.muted, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
        >
          Reset demo
        </button>
      </div>
      </div>
    </main>
  );
}
