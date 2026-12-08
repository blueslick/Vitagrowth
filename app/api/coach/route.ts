// POST /api/coach (T07 morning, T18 evening; Dan)
// Body: { mode: 'morning' | 'evening', profile, readiness, quests, recentLog }
// Reply: { message: string } — always. Falls back to a stored message on
// no key, timeout, API error or an unusable reply.
// Sends Claude only: first name, goal, obstacle, readiness, quests and a 7-day summary.
import { callClaude } from '../_lib/claude';
import {
  COACH_MODEL,
  COACH_SYSTEM,
  coachFallback,
  parseCoachReply,
  type CoachMode,
  type ReadinessLevel,
} from '@/lib/prompts';
import type { LogEntry, Profile, Quest } from '@/lib/types';
import { shiftDate } from '@/lib/dates';

interface CoachBody {
  mode?: unknown;
  date?: unknown;
  profile?: Partial<Profile>;
  readiness?: unknown;
  quests?: Quest[];
  recentLog?: LogEntry[];
  planChange?: unknown;   // T42: plain-text reason for this week's plan change, if any
}

// The app's log dates are 'YYYY-MM-DD' in Singapore time. Vercel's clock is UTC, so
// "today" is worked out in Asia/Singapore here rather than with todayStr().
const SINGAPORE_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Singapore',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function singaporeToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    SINGAPORE_DATE.formatToParts(now).map((p): [string, string] => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// True only for a real calendar date written as YYYY-MM-DD (rejects e.g. 2026-02-30).
function isDateStr(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

interface DaySummary {
  meals: number;
  activeMinutes: number;
  checkedIn: boolean;
  mood?: number;
}

// "badminton" for an Other entry with a sport, otherwise the kind. The sport is typed by the user,
// so it is flattened to one short line before it goes into the coach prompt.
function activityName(a: { kind: string; sport?: unknown }): string {
  const sport = typeof a.sport === 'string' ? a.sport.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  return a.kind === 'other' && sport ? sport.toLowerCase() : a.kind;
}

function summarise(log: LogEntry[], today: string) {
  const from = shiftDate(today, -6);
  const days: Record<string, DaySummary> = {};
  for (const e of log) {
    if (!e || typeof e.date !== 'string' || e.date < from || e.date > today) continue;
    const d = (days[e.date] ??= { meals: 0, activeMinutes: 0, checkedIn: false });
    if (e.type === 'meal') d.meals += 1;
    if (e.type === 'activity') d.activeMinutes += Number(e.data?.minutes) || 0;
    if (e.type === 'checkin') {
      d.checkedIn = true;
      d.mood = e.data?.mood;
    }
  }
  const todayEntries = log.filter((e) => e?.date === today);
  return {
    days: Object.entries(days)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, d]) => ({ date, ...d })),
    // Evening mode needs real things from today to name.
    today: {
      meals: todayEntries.flatMap((e) => (e.type === 'meal' ? [e.data.name] : [])),
      activities: todayEntries.flatMap((e) =>
        e.type === 'activity' ? [`${e.data.minutes} min ${activityName(e.data)}`] : [],
      ),
      breathing: todayEntries.some((e) => e.type === 'breathing'),
    },
  };
}

// GET /api/coach: setup check. Says whether the key is configured, never the key itself.
export function GET() {
  return Response.json({ keyConfigured: Boolean(process.env.ANTHROPIC_API_KEY) });
}

export async function POST(req: Request) {
  let body: CoachBody;
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const mode: CoachMode = body.mode === 'evening' ? 'evening' : 'morning';
  const readiness: ReadinessLevel =
    body.readiness === 'low' || body.readiness === 'high' ? body.readiness : 'medium';
  const fallback = () => Response.json({ message: coachFallback(mode, readiness) });

  const profile = body.profile ?? {};
  const firstName = typeof profile.name === 'string' ? profile.name.trim().split(/\s+/)[0] : '';
  const quests = Array.isArray(body.quests) ? body.quests : [];
  const log = Array.isArray(body.recentLog) ? body.recentLog : [];

  // Prefer the client's own date when it sends a valid one; otherwise use Singapore's today.
  const requestedDate = body.date;
  const today = isDateStr(requestedDate) ? requestedDate : singaporeToday();

  const input = {
    mode,
    firstName: firstName || 'there',
    goal: profile.goal ?? 'get_fitter',
    obstacle: profile.obstacle ?? 'motivation',
    readiness,
    quests: quests.map((q) => q?.title).filter((t) => typeof t === 'string'),
    recent: summarise(log, today),
    // Words only. The app already decided the numbers in it.
    planChange: typeof body.planChange === 'string' && body.planChange.trim() !== '' ? body.planChange.trim().slice(0, 300) : undefined,
  };

  const reply = await callClaude({
    model: COACH_MODEL,
    system: COACH_SYSTEM,
    content: [{ type: 'text', text: JSON.stringify(input) }],
    maxTokens: 1000,
  });
  const message = reply === null ? null : parseCoachReply(reply);
  return message === null ? fallback() : Response.json({ message });
}
