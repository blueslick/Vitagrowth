'use client';
// Profile (T37). The equipped banner behind name, Sprout and level; XP to the next level; the next banner;
// the banner collection (tap an unlocked one to equip it); streak, total XP and days logged.
// Every number comes from lib/rules/rewards and lib/store. No writes except the equipped banner.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Sprout, theme } from '@/components';
import { getProgress, readinessOn, setBanner, useAppState, useStoreReady } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import { BANNERS, XP_PER_LEVEL, equippedBanner, nextBanner, unlockedBanners, xpAtLevel } from '@/lib/rules/rewards';
import BannerArt from '@/app/_profile/BannerArt';

const card: React.CSSProperties = {
  background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius, padding: 16,
};

function Lock() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const state = useAppState();
  const ready = useStoreReady();

  // No profile after a reset: send the user to onboarding. Shows Loading until then.
  useEffect(() => {
    if (ready && state === null) router.replace('/onboarding');
  }, [ready, state, router]);

  return (
    <main data-wide className="grid content-start gap-4 px-4 py-5 lg:grid-cols-2 lg:gap-6" style={{ fontFamily: theme.font }}>
      <div className="lg:col-span-2">
        <Link href="/" style={{ fontSize: 14, color: theme.muted }}>
          &larr; Back to Home
        </Link>
        <h1 style={{ margin: '12px 0 0', fontSize: 28, fontWeight: 800, color: theme.text }}>Profile</h1>
      </div>
      {!ready || state === null ? <p style={{ color: theme.muted, margin: 0 }}>Loading...</p> : <ProfileBody state={state} />}
    </main>
  );
}

function ProfileBody({ state }: { state: NonNullable<ReturnType<typeof useAppState>> }) {
  const p = getProgress(state);
  const banner = equippedBanner(p.level, state.banner);
  const unlocked = new Set(unlockedBanners(p.level).map((b) => b.id));
  const next = nextBanner(p.level, p.xp);
  const into = p.xp - xpAtLevel(p.level);
  const pct = Math.round((into / XP_PER_LEVEL) * 100);
  const daysLogged = new Set(state.log.map((e) => e.date)).size;
  const readiness = readinessOn(state, todayStr()) ?? 'medium';

  return (
    <>
      <div className="grid content-start gap-4">
        <section aria-label="Profile header" style={{
          position: 'relative', overflow: 'hidden', borderRadius: theme.radius, border: `1px solid ${theme.line}`,
          minHeight: 200, display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 6,
          padding: '24px 20px', textAlign: 'center', color: banner.ink,
        }}>
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
            <BannerArt banner={banner} />
          </div>
          <div style={{ position: 'relative', zIndex: 1, display: 'grid', justifyItems: 'center', gap: 6 }}>
            <Sprout readiness={readiness} streak={p.streak} size={80} />
            <h2 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{state.profile.name}</h2>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Level {p.level} · {banner.name} banner</div>
          </div>
        </section>

        <section aria-label="Level progress" style={{ ...card, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <h2 className="caps" style={{ margin: 0 }}>Level {p.level}</h2>
            <span style={{ fontSize: 13, color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>{into} / {XP_PER_LEVEL} XP</span>
          </div>
          <div role="progressbar" aria-label={`Progress to Level ${p.level + 1}`} aria-valuemin={0} aria-valuemax={XP_PER_LEVEL} aria-valuenow={into}
            style={{ height: 12, borderRadius: 999, background: theme.line, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, borderRadius: 999, background: theme.good }} />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: theme.muted }}>{XP_PER_LEVEL - into} XP to Level {p.level + 1}</p>
        </section>

        <section aria-label="Next reward" style={{ ...card, display: 'flex', alignItems: 'center', gap: 14 }}>
          {next ? (
            <>
              <div style={{ width: 96, height: 56, flex: 'none', borderRadius: 12, overflow: 'hidden' }}>
                <BannerArt banner={next.banner} />
              </div>
              <div>
                <div className="caps">Next reward</div>
                <div style={{ fontWeight: 800, fontSize: 16, fontVariantNumeric: 'tabular-nums' }}>
                  {next.banner.name} banner at Level {next.level}: {next.xpToGo} XP to go
                </div>
              </div>
            </>
          ) : (
            <div>
              <div className="caps">Next reward</div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>Every banner is unlocked</div>
            </div>
          )}
        </section>
      </div>

      <div className="grid content-start gap-4">
        <section aria-label="Banners" style={{ ...card, display: 'grid', gap: 12 }}>
          <h2 className="caps" style={{ margin: 0 }}>Banners</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            {BANNERS.map((b) => {
              const on = unlocked.has(b.id);
              const equipped = on && banner.id === b.id;
              const label = on
                ? `${b.name} banner, Level ${b.level}${equipped ? ', equipped' : ', tap to equip'}`
                : `${b.name} banner, locked until Level ${b.level}`;
              return (
                <li key={b.id}>
                  <button
                    type="button"
                    disabled={!on}
                    aria-pressed={on ? equipped : undefined}
                    aria-label={label}
                    onClick={() => setBanner(b.id)}
                    style={{
                      width: '100%', display: 'grid', gap: 6, padding: 6, borderRadius: 14, cursor: on ? 'pointer' : 'default',
                      background: theme.bg, font: 'inherit', color: theme.text, textAlign: 'left',
                      border: `2px solid ${equipped ? theme.good : theme.line}`,
                    }}
                  >
                    <div style={{ height: 52, borderRadius: 10, overflow: 'hidden', filter: on ? 'none' : 'grayscale(1)', opacity: on ? 1 : 0.4 }}>
                      <BannerArt banner={b} />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 800, opacity: on ? 1 : 0.6 }}>{b.name}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: equipped ? theme.good : theme.muted, display: 'flex', alignItems: 'center', gap: 4 }}>
                      {on ? (equipped ? 'Equipped' : 'Tap to equip') : <><Lock /> Level {b.level}</>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label="Totals" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
          {[
            { label: 'Streak', value: `${p.streak}`, unit: p.streak === 1 ? 'day' : 'days' },
            { label: 'Total XP', value: p.xp.toLocaleString('en-US'), unit: 'XP' },
            { label: 'Days logged', value: `${daysLogged}`, unit: daysLogged === 1 ? 'day' : 'days' },
          ].map((s) => (
            <div key={s.label} style={{ ...card, padding: 12, display: 'grid', gap: 2, textAlign: 'center' }}>
              <span className="caps">{s.label}</span>
              <span style={{ fontSize: 22, fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{s.value}</span>
              <span style={{ fontSize: 12, color: theme.muted }}>{s.unit}</span>
            </div>
          ))}
        </section>

        <Link href="/onboarding" style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
          Your plan
          <span aria-hidden="true" style={{ color: theme.muted }}>&rsaquo;</span>
        </Link>
      </div>
    </>
  );
}
