// POST /api/chat (T31, Dan): Sprout chat.
// Body: { messages: { role: 'user' | 'sprout'; text: string }[], context: ChatContext }
// Reply: { message: string } — always. Stored fallback on no key, timeout or error.
// Sends Claude only: first name, goal, obstacle, readiness, quest titles, today's
// calories and target, and the last few chat messages.
import { callClaude } from '../_lib/claude';
import { COACH_MODEL } from '@/lib/prompts';
import { CHAT_FALLBACK, CHAT_SYSTEM, MAX_MESSAGE_CHARS, MAX_TURNS, parseChatReply } from './prompt';

interface ChatMessage {
  role: 'user' | 'sprout';
  text: string;
}

interface ChatBody {
  messages?: unknown;
  context?: {
    firstName?: unknown;
    goal?: unknown;
    obstacle?: unknown;
    readiness?: unknown;
    quests?: unknown;
    kcalToday?: unknown;
    calorieTarget?: unknown;
    planChange?: unknown;   // T42: plain-text reason for this week's plan change, if any
  };
}

const str = (v: unknown, max = 60) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

function cleanMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m): m is ChatMessage =>
        !!m && (m.role === 'user' || m.role === 'sprout') && typeof m.text === 'string' && m.text.trim() !== '',
    )
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, MAX_MESSAGE_CHARS) }))
    .slice(-MAX_TURNS);
}

export async function POST(req: Request) {
  let body: ChatBody;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }

  const messages = cleanMessages(body.messages);
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }

  const c = body.context ?? {};
  const readiness = c.readiness === 'low' || c.readiness === 'medium' || c.readiness === 'high' ? c.readiness : null;
  const input = {
    firstName: str(c.firstName, 40).split(/\s+/)[0] || 'there',
    goal: str(c.goal) || 'get_fitter',
    obstacle: str(c.obstacle) || 'motivation',
    readiness,
    quests: Array.isArray(c.quests) ? c.quests.map((q) => str(q, 80)).filter(Boolean).slice(0, 5) : [],
    kcalToday: num(c.kcalToday),
    calorieTarget: num(c.calorieTarget),
    planChange: str(c.planChange, 300) || undefined,
    conversation: messages,
  };

  const reply = await callClaude({
    model: COACH_MODEL,
    system: CHAT_SYSTEM,
    content: [{ type: 'text', text: JSON.stringify(input) }],
    maxTokens: 1000,
  });
  const message = reply === null ? null : parseChatReply(reply);
  return Response.json({ message: message ?? CHAT_FALLBACK });
}
