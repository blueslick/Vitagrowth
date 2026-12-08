// POST /api/meal-scan (T06, Dan)
// Body: { imageBase64?: string; text?: string; portion?: 'small' | 'regular' | 'large' }
//       (portion is ignored unless it is one of those three values)
// Reply: { name, kcal, protein_g, carbs_g, fat_g, confidence,
//          portion_visible?, full_meal?, ingredients? }   (last three optional: T39, T40)
//      | { error: 'not_food' }    -> screen says "that doesn't look like food"
//      | { error: 'scan_failed' } -> screen shows the manual entry form
// Claude only estimates; the user confirms or edits before anything is logged.
import { callClaude, parseImage, type ContentBlock } from '../_lib/claude';
import {
  MEAL_SCAN_TIMEOUT_MS,
  MEAL_MODEL,
  MEAL_SCAN_SYSTEM,
  PORTIONS,
  parseMealReply,
} from '@/lib/prompts';

// Vercel rejects request bodies over 4.5 MB, so the screen should shrink photos first.
const MAX_IMAGE_CHARS = 4_000_000;
const MAX_TEXT_CHARS = 500;
// Failed replies came back in about 2 s, so a second try fits in the same budget.
// Skip the retry when less than this is left.
const MIN_RETRY_MS = 3000;

// Lets the platform run the route past its default limit, for the 25 s scan budget.
export const maxDuration = 30;

const failed = () => Response.json({ error: 'scan_failed' });

export async function POST(req: Request) {
  let body: { imageBase64?: unknown; text?: unknown; portion?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT_CHARS) : '';
  const imageRaw = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
  // Only a known size is used; anything else is ignored rather than rejected.
  const portion = PORTIONS.find((p) => p === body.portion);
  if (!text && !imageRaw) {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }

  const content: ContentBlock[] = [];
  if (imageRaw) {
    if (imageRaw.length > MAX_IMAGE_CHARS) return failed();
    const image = parseImage(imageRaw);
    if (!image) return failed();
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: image.mediaType, data: image.data },
    });
  }
  const lines: string[] = [];
  if (portion) lines.push(`Portion size: ${portion}.`);
  if (!text) lines.push('Estimate the meal in this photo.');
  else if (imageRaw) lines.push(`Details from the user: ${text}`);
  else lines.push(`Meal description: ${text}`);
  content.push({ type: 'text', text: lines.join('\n') });

  // Up to two tries inside one time budget. A try that errors or returns text that
  // fails the checks is retried if there is time left; a timeout is not retried.
  const deadline = Date.now() + MEAL_SCAN_TIMEOUT_MS;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const timeoutMs = deadline - Date.now();
    if (attempt === 2 && timeoutMs < MIN_RETRY_MS) break;

    const reply = await callClaude({
      model: MEAL_MODEL,
      system: MEAL_SCAN_SYSTEM,
      content,
      // Raised from 2000 for the ingredient list and full-meal numbers (T39, T40).
      maxTokens: 2500,
      timeoutMs,
      refusalFallback: true,
    });
    if (reply === null) continue;

    const result = parseMealReply(reply);
    if (result !== null) return Response.json(result);
    console.error('Meal reply failed checks, attempt', attempt, reply.slice(0, 120));
  }
  return failed();
}
