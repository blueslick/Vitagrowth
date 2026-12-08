'use client';

// T31 (Dan): floating Sprout button on every screen that opens a chat with the coach.
// Talks to POST /api/chat. Reads today's readiness, quests and calories from the store
// so Sprout can quote the app's own numbers; Claude never sets them.
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Sprout from '@/components/Sprout';
import { entriesOn, questsOn, readinessOn, useAppState } from '@/lib/store';
import { todayStr } from '@/lib/dates';

interface Msg {
  role: 'user' | 'sprout';
  text: string;
}

const STARTERS = ["I'm too tired to work out", 'What should I eat for dinner?', 'How am I doing today?'];

// The tip shows at most once per browser session and hides itself after TIP_MS (× closes it sooner).
const TIP_KEY = 'sprout-tip-shown';
const TIP_MS = 4000;
// Room the chat adds at the end of the page, so the last content can scroll above the floating button.
// The button's top edge sits 148px above the screen bottom (plus safe area); the page already has pb-24.
const PAGE_SPACE = 'calc(72px + env(safe-area-inset-bottom))';

export default function SproutChat() {
  const path = usePathname();
  const state = useAppState();
  const hasState = state !== null;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  // The tip starts on unless this browser session has already shown it.
  const [tipOn, setTipOn] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !window.sessionStorage.getItem(TIP_KEY);
    } catch {
      return true; // storage blocked (private mode): the tip shows once per page load
    }
  });
  const listRef = useRef<HTMLDivElement>(null);

  // Record that the tip has been shown once the store has loaded and it is on screen.
  useEffect(() => {
    if (!hasState) return;
    try {
      window.sessionStorage.setItem(TIP_KEY, '1');
    } catch {
      /* storage blocked: nothing to record */
    }
  }, [hasState]);

  // Auto-hide the tip after a few seconds (the × button closes it sooner).
  useEffect(() => {
    if (!tipOn || !hasState) return;
    const timer = window.setTimeout(() => setTipOn(false), TIP_MS);
    return () => window.clearTimeout(timer);
  }, [tipOn, hasState]);

  function openChat() {
    setTipOn(false);
    setOpen(true);
  }

  const today = todayStr();
  const readiness = state ? readinessOn(state, today) : null;
  const firstName = state?.profile.name.trim().split(/\s+/)[0] ?? '';

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy, open]);

  // Onboarding has its own flow; keep the screen clear there.
  if (path.startsWith('/onboarding')) return null;

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, text: t }];
    setMsgs(next);
    setDraft('');
    setBusy(true);
    try {
      const context = state
        ? {
            firstName,
            goal: state.profile.goal,
            obstacle: state.profile.obstacle,
            readiness,
            quests: questsOn(state, today).map((q) => q.title),
            kcalToday: entriesOn(state, today).reduce((s, e) => (e.type === 'meal' ? s + e.data.kcal : s), 0),
            calorieTarget: state.plan.calorieTarget,
          }
        : {};
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: next, context }),
      });
      const data = (await res.json()) as { message?: string };
      setMsgs((m) => [...m, { role: 'sprout', text: data.message ?? 'Sorry, I lost my train of thought. Try again?' }]);
    } catch {
      setMsgs((m) => [...m, { role: 'sprout', text: "I can't reach the internet right now. Your quests on Home still work offline." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        // Lines up with the page column: 430px on phones, 560px from the md breakpoint.
        <div
          className="fixed z-40 flex items-end gap-2 right-[max(16px,calc((100vw-430px)/2+16px))] md:right-[max(16px,calc((100vw-560px)/2+16px))] lg:right-[max(24px,calc((100vw-920px)/2))]"
          style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }}
        >
          {state && tipOn && (
            <div
              className="relative mb-3 flex max-w-[210px] items-start gap-2 rounded-[18px] rounded-br-[6px] border border-[var(--line)] bg-[var(--card)] py-2.5 pl-3.5 pr-2"
              style={{ boxShadow: 'var(--shadow)' }}
            >
              <button type="button" onClick={openChat} className="text-left">
                <span className="block text-sm font-extrabold leading-tight text-[var(--text)]">
                  Chat to your personal AI coach
                </span>
                <span className="mt-0.5 block text-xs text-[var(--muted)]">Ask Sprout anything about today</span>
              </button>
              <button
                type="button"
                aria-label="Hide tip"
                onClick={() => setTipOn(false)}
                className="-mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-base text-[var(--muted)]"
              >
                ×
              </button>
            </div>
          )}
          <button
            type="button"
            aria-label="Chat with Sprout, your AI coach"
            onClick={openChat}
            className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] transition-transform active:scale-95"
            style={{ boxShadow: 'var(--shadow)' }}
          >
            <Sprout readiness={readiness ?? 'medium'} size={46} />
            <span className="absolute -right-0.5 -top-0.5 rounded-full bg-[var(--good)] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[var(--on-good)]">
              AI
            </span>
          </button>
        </div>
      )}

      {/* In-flow space after the page content (this sits after it in the body). */}
      <div aria-hidden="true" data-sprout-space style={{ height: PAGE_SPACE }} />

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30" onClick={() => setOpen(false)}>
          <section
            role="dialog"
            aria-label="Chat with Sprout"
            onClick={(e) => e.stopPropagation()}
            className="flex h-[78vh] w-full max-w-[430px] md:max-w-[560px] flex-col overflow-hidden rounded-t-[28px] bg-[var(--bg)]"
            style={{ boxShadow: 'var(--shadow)', paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <header className="flex items-center gap-3 border-b border-[var(--line)] bg-[var(--card)] px-4 py-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--bg)]">
                <Sprout readiness={readiness ?? 'medium'} size={34} />
              </span>
              <div className="flex-1">
                <h2 className="text-base font-extrabold leading-tight">Sprout</h2>
                <p className="text-xs text-[var(--muted)]">{busy ? 'typing…' : 'Your personal AI coach'}</p>
              </div>
              <button
                type="button"
                aria-label="Close chat"
                onClick={() => setOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-lg text-[var(--muted)]"
              >
                ×
              </button>
            </header>

            <div ref={listRef} className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-4">
              <Bubble role="sprout">
                {`Hi${firstName ? ` ${firstName}` : ''}! I'm Sprout. Ask me anything about today: food, moving, sleep, or how you're feeling.`}
              </Bubble>
              {msgs.map((m, i) => (
                <Bubble key={i} role={m.role}>
                  {m.text}
                </Bubble>
              ))}
              {busy && (
                <div className="flex gap-1 self-start rounded-[18px] rounded-bl-[6px] bg-[var(--card)] px-4 py-3" aria-label="Sprout is typing">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className="h-2 w-2 animate-bounce rounded-full bg-[var(--muted)]"
                      style={{ animationDelay: `${d * 150}ms` }}
                    />
                  ))}
                </div>
              )}
              {msgs.length === 0 && !busy && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-semibold text-[var(--good)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form
              className="flex items-center gap-2 border-t border-[var(--line)] bg-[var(--card)] p-3"
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
            >
              <input
                aria-label="Message Sprout"
                value={draft}
                maxLength={500}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Message Sprout…"
                className="min-w-0 flex-1 rounded-full border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] outline-none placeholder:text-[var(--muted)] focus-visible:border-[var(--good)]"
              />
              <button
                type="submit"
                aria-label="Send"
                disabled={busy || draft.trim() === ''}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--btn)] text-[var(--on-btn)] disabled:opacity-40"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function Bubble({ role, children }: { role: Msg['role']; children: React.ReactNode }) {
  const mine = role === 'user';
  return (
    <p
      className={`max-w-[82%] whitespace-pre-wrap px-4 py-2.5 text-[15px] leading-snug ${
        mine
          ? 'self-end rounded-[18px] rounded-br-[6px] bg-[var(--btn)] text-[var(--on-btn)]'
          : 'self-start rounded-[18px] rounded-bl-[6px] bg-[var(--card)] text-[var(--text)]'
      }`}
    >
      {children}
    </p>
  );
}
