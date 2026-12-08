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
import { shiftDate, todayStr } from '@/lib/dates';

interface CoachBody {
  mode?: unknown;
  profile?: Partial<Profile>;
  readiness?: unknown;
  quests?: Quest[];
  recentLog?: LogEntry[];
}

interface DaySummary {
  meals: number;
  activeMinutes: number;
  checkedIn: boolean;
  mood?: number;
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
        e.type === 'activity' ? [`${e.data.minutes} min ${e.data.kind}`] : [],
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

  const input = {
    mode,
    firstName: firstName || 'there',
    goal: profile.goal ?? 'get_fitter',
    obstacle: profile.obstacle ?? 'motivation',
    readiness,
    quests: quests.map((q) => q?.title).filter((t) => typeof t === 'string'),
    recent: summarise(log, todayStr()),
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
