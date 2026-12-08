// POST /api/meal-scan (T06, Dan)
// Body: { imageBase64?: string; text?: string; portion?: 'small' | 'regular' | 'large' }
//       (portion is ignored unless it is one of those three values)
// Reply: { name, kcal, protein_g, carbs_g, fat_g, confidence }
//      | { error: 'not_food' }    -> screen says "that doesn't look like food"
//      | { error: 'scan_failed' } -> screen shows the manual entry form
// Claude only estimates; the user confirms or edits before anything is logged.
import { callClaude, parseImage, type ContentBlock } from '../_lib/claude';
import { MEAL_MODEL, MEAL_SCAN_SYSTEM, PORTIONS, parseMealReply } from '@/lib/prompts';

// Vercel rejects request bodies over 4.5 MB, so the screen should shrink photos first.
const MAX_IMAGE_CHARS = 4_000_000;
const MAX_TEXT_CHARS = 500;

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

  const reply = await callClaude({
    model: MEAL_MODEL,
    system: MEAL_SCAN_SYSTEM,
    content,
    maxTokens: 2000,
  });
  if (reply === null) return failed();

  const result = parseMealReply(reply);
  return result === null ? failed() : Response.json(result);
}
