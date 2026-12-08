'use client';
// Squad screen (T47). Private and opt-in: create or join a squad, see this week's ranking.
// Squads only see the weekly plan score and streak. Friends are simulated for the hackathon.
// Every number comes from lib/rules/leaderboard via the store. No writes except create, join and leave.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { theme } from '@/components';
import { createSquad, getProgress, getState, joinSquad, leaveSquad, useAppState, useStoreReady } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import { isValidCode, lastWeekTop, normaliseCode, squadBoard, weekDates } from '@/lib/rules/leaderboard';
import type { BoardRow } from '@/lib/rules/leaderboard';
import type { AppState, Squad } from '@/lib/types';

const SCORE_LINE = "Weekly plan score = quests done ÷ quests due, Monday to today (3 a day: Move, Eat, Mind).";
const PRIVACY_LINE = 'Squads only see your weekly plan score and streak.';
const DEMO_LINE = 'Demo: friends are simulated.';

const btnBase: React.CSSProperties = {
  borderRadius: 999, padding: '12px 16px', fontWeight: 800, fontSize: 14, fontFamily: 'inherit',
  cursor: 'pointer', border: 'none',
};
const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 14,
  border: `1px solid ${theme.line}`, background: theme.bg, color: theme.text,
  fontSize: 16, fontFamily: 'inherit',   // 16px keeps iOS from zooming in
};
const card: React.CSSProperties = {
  background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius, padding: 16,
  display: 'grid', gap: 12,
};

// "7 Dec" from a YYYY-MM-DD string.
function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function Explainer() {
  return (
    <section aria-label="About squads" style={card}>
      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Private. Opt-in. Only friends you invite.</h2>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: theme.muted }}>
        A squad ranks its members each week on how well they stuck to their plan. Nothing is public.
        {' '}{PRIVACY_LINE}
      </p>
    </section>
  );
}

function CreateForm() {
  const [name, setName] = useState('');
  const clean = name.trim();
  return (
    <form
      aria-label="Create a squad"
      style={card}
      onSubmit={(e) => { e.preventDefault(); if (clean) createSquad(clean); }}
    >
      <label style={{ display: 'grid', gap: 6 }}>
        <span className="caps">Create a squad</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="Squad name"
          aria-label="Squad name"
          style={inputStyle}
        />
      </label>
      <button
        type="submit"
        className="btn-primary"
        disabled={!clean}
        style={{ ...btnBase, opacity: clean ? 1 : 0.6, cursor: clean ? 'pointer' : 'default' }}
      >
        Create squad
      </button>
    </form>
  );
}

function JoinForm() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      aria-label="Join a squad"
      style={card}
      onSubmit={(e) => {
        e.preventDefault();
        if (!isValidCode(code)) { setError('Codes are six letters or numbers.'); return; }
        if (!joinSquad(code)) setError('That code did not work. Try again.');
      }}
    >
      <label style={{ display: 'grid', gap: 6 }}>
        <span className="caps">Join with a code</span>
        <input
          value={code}
          onChange={(e) => { setCode(normaliseCode(e.target.value)); setError(null); }}
          maxLength={6}
          placeholder="e.g. SJ2K7P"
          aria-label="Invite code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          style={{ ...inputStyle, letterSpacing: '0.12em', textTransform: 'uppercase' }}
        />
      </label>
      {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: theme.low }}>{error}</p>}
      <button
        type="submit"
        disabled={!code}
        style={{ ...btnBase, background: theme.card, color: theme.text, border: `1px solid ${theme.line}`, opacity: code ? 1 : 0.6 }}
      >
        Join squad
      </button>
    </form>
  );
}

function Row({ row, colour }: { row: BoardRow; colour: string }) {
  return (
    <li
      style={{
        display: 'grid', gridTemplateColumns: '28px 36px 1fr', alignItems: 'center', gap: 10,
        padding: '10px 12px', borderRadius: 14,
        background: row.isYou ? 'color-mix(in srgb, var(--good) 14%, var(--card))' : 'transparent',
        border: `1px solid ${row.isYou ? theme.good : 'transparent'}`,
      }}
    >
      <span style={{ fontSize: 15, fontWeight: 800, color: row.isYou ? theme.good : theme.muted, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
        {row.rank}
      </span>
      <span aria-hidden="true" style={{
        width: 36, height: 36, borderRadius: 999, background: colour, color: '#fff',
        display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 15,
      }}>
        {row.name.charAt(0).toUpperCase()}
      </span>
      <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {row.name}{row.isYou && <span style={{ fontWeight: 600, color: theme.muted, fontSize: 13 }}> (you)</span>}
          </span>
          <span style={{ fontWeight: 800, fontSize: 14, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            {row.weeklyScore}%
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div aria-hidden="true" style={{ flex: 1, height: 10, borderRadius: 999, background: theme.line, overflow: 'hidden' }}>
            <div style={{
              height: '100%', width: `${row.weeklyScore}%`, borderRadius: 999,
              background: row.isYou ? theme.good : theme.info,
            }} />
          </div>
          <span style={{ fontSize: 12, color: theme.muted, whiteSpace: 'nowrap' }}>
            {row.streak}-day streak
          </span>
        </div>
      </div>
    </li>
  );
}

function InSquad({ squad, youName, streak, state, today }: {
  squad: Squad;
  youName: string;
  streak: number;
  state: Pick<AppState, 'log' | 'plan' | 'planChanges'>;
  today: string;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const inviteUrl = `${window.location.origin}/squad?join=${squad.code}`;
  const weekStart = weekDates(today)[0];
  const rows = squadBoard({ youName, streak, state, friends: squad.friends, asOf: today });
  const colourByName = new Map(squad.friends.map((f) => [f.name, f]));
  const top = lastWeekTop(rows);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true); setCopyFailed(false);
    } catch {
      setCopied(false); setCopyFailed(true);   // the link is shown in full, so it can be selected by hand
    }
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <section aria-label="Squad" style={card}>
        <div>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{squad.name}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: theme.muted }}>
            Week of {shortDate(weekStart)} · resets Monday
          </p>
        </div>

        <div style={{ display: 'grid', gap: 8 }}>
          <span className="caps">Invite code</span>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: '0.14em', fontVariantNumeric: 'tabular-nums' }}>
              {squad.code}
            </span>
            <button
              type="button"
              onClick={copyInvite}
              className="btn-primary"
              style={{ ...btnBase, padding: '10px 14px' }}
            >
              {copied ? 'Invite link copied' : 'Copy invite link'}
            </button>
          </div>
          <code style={{ fontSize: 12, color: theme.muted, wordBreak: 'break-all' }}>{inviteUrl}</code>
          {copyFailed && <p role="status" style={{ margin: 0, fontSize: 12, color: theme.low }}>Copy did not work. Select the link above instead.</p>}
        </div>

        <p style={{ margin: 0, fontSize: 12, color: theme.muted, lineHeight: 1.5 }}>{SCORE_LINE}</p>
        <p style={{ margin: 0, fontSize: 12, color: theme.muted }}>{PRIVACY_LINE}</p>
      </section>

      <section aria-label="This week" style={card}>
        <h2 className="caps" style={{ margin: 0 }}>This week</h2>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {rows.map((r) => (
            <Row key={r.name} row={r} colour={r.isYou ? theme.btn : colourByName.get(r.name)?.colour ?? theme.info} />
          ))}
        </ol>
        {top && (
          <p style={{ margin: 0, fontSize: 13, color: theme.muted }}>
            Last week&apos;s top: <strong style={{ color: theme.text }}>{top.isYou ? 'You' : top.name}</strong> ({top.lastWeekScore}%)
          </p>
        )}
      </section>

      <section aria-label="Leave squad" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            style={{ ...btnBase, background: 'none', color: theme.muted, textDecoration: 'underline', padding: 8 }}
          >
            Leave squad
          </button>
        ) : (
          <div role="alertdialog" aria-label="Confirm leave" style={{ ...card, width: '100%', boxSizing: 'border-box' }}>
            <p style={{ margin: 0, fontWeight: 700 }}>Leave {squad.name}?</p>
            <p style={{ margin: 0, fontSize: 13, color: theme.muted }}>You will stop seeing this squad&apos;s ranking. You can join again with the code.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => { leaveSquad(); setConfirming(false); }}
                style={{ ...btnBase, flex: 1, background: theme.low, color: '#fff' }}
              >
                Yes, leave
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                style={{ ...btnBase, flex: 1, background: theme.card, color: theme.text, border: `1px solid ${theme.line}` }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function SquadPage() {
  const router = useRouter();
  const state = useAppState();
  const ready = useStoreReady();
  const today = todayStr();
  // /squad?join=CODE, read once when the page mounts (client only; nothing shows until the store is ready).
  // The notice is worked out here too, against the squad the user had at that moment.
  const [link] = useState<{ code: string; notice: string | null } | null>(() => {
    if (typeof window === 'undefined') return null;
    const code = new URLSearchParams(window.location.search).get('join');
    if (!code) return null;
    const current = getState()?.squad ?? null;
    let notice: string | null = null;
    if (!isValidCode(code)) notice = 'That invite link has a code that does not work.';
    else if (current && current.code !== normaliseCode(code)) notice = `You are already in ${current.name}. Leave it first to join this squad.`;
    return { code: normaliseCode(code), notice };
  });
  const handledJoin = useRef(false);

  // No profile after a reset: send the user to onboarding. Shows Loading until then.
  useEffect(() => {
    if (ready && state === null) router.replace('/onboarding');
  }, [ready, state, router]);

  // Join once (a store write only), then clear the parameter so a refresh does not join again.
  useEffect(() => {
    if (handledJoin.current || !ready || !state || !link) return;
    handledJoin.current = true;
    if (!link.notice && !state.squad) joinSquad(link.code);
    router.replace('/squad');
  }, [ready, state, link, router]);

  return (
    <main className="grid content-start gap-4 p-4" style={{ fontFamily: theme.font }}>
      <div>
        <Link href="/" style={{ fontSize: 14, color: theme.muted }}>
          &larr; Back to Home
        </Link>
        <h1 style={{ margin: '12px 0 0', fontSize: 28, fontWeight: 800, color: theme.text }}>Squad</h1>
      </div>
      {!ready || state === null ? <p style={{ color: theme.muted, margin: 0 }}>Loading...</p> : (
        <>
          {link?.notice && (
            <p role="status" style={{ margin: 0, padding: '10px 14px', borderRadius: 14, background: theme.card, border: `1px solid ${theme.line}`, fontSize: 14 }}>
              {link.notice}
            </p>
          )}
          {state.squad ? (
            <InSquad
              squad={state.squad}
              youName={state.profile.name}
              streak={getProgress(state).streak}
              state={state}
              today={today}
            />
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              <Explainer />
              <CreateForm />
              <JoinForm />
            </div>
          )}
          <p style={{ margin: 0, fontSize: 12, color: theme.muted, textAlign: 'center' }}>{DEMO_LINE}</p>
        </>
      )}
    </main>
  );
}
