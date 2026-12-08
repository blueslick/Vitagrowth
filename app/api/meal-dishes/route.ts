// POST /api/meal-dishes (T41, Dan)
// Body: { images?: string[]; text?: string }
//       1 to 4 photos (base64 or data URLs), each a different food or drink, and/or a note.
// Reply: { dishes: [{ name, kcal, protein_g, carbs_g, fat_g, confidence, ingredients? }], people: number | null }
//      | { error: 'not_food' }    -> screen says "that doesn't look like food"
//      | { error: 'scan_failed' } -> screen lets the user add the dishes by hand
// Claude only estimates each item. Totals, shares and shared-dish portions are worked out by code on the screen.
import { callClaude, parseImage, type ContentBlock } from '../_lib/claude';
import {
  MEAL_SCAN_TIMEOUT_MS,
  MEAL_DISHES_SYSTEM,
  MEAL_MODEL,
  parseDishesReply,
} from '@/lib/prompts';


// Several photos in one Claude call take longer than 8 s; the scan budget is 25 s.
export const maxDuration = 30;
const MAX_IMAGES = 4;
// Vercel rejects request bodies over 4.5 MB, so all photos together stay under this.
const MAX_TOTAL_IMAGE_CHARS = 4_000_000;
const MAX_TEXT_CHARS = 500;
// Same retry rule as meal-scan: a second try only if this much of the time budget is left.
const MIN_RETRY_MS = 3000;

const failed = () => Response.json({ error: 'scan_failed' });

export async function POST(req: Request) {
  let body: { images?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT_CHARS) : '';
  const imagesRaw = body.images === undefined ? [] : body.images;
  if (!Array.isArray(imagesRaw) || imagesRaw.length > MAX_IMAGES || !imagesRaw.every((i) => typeof i === 'string')) {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }
  const images = imagesRaw as string[];
  if (!text && images.length === 0) {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }
  if (images.reduce((sum, i) => sum + i.length, 0) > MAX_TOTAL_IMAGE_CHARS) return failed();

  const content: ContentBlock[] = [];
  for (const raw of images) {
    const image = parseImage(raw);
    if (!image) return failed();
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: image.mediaType, data: image.data },
    });
  }
  if (images.length > 0) {
    content.push({
      type: 'text',
      text: text
        ? `Photos: ${images.length}.\nNote from the user: ${text}`
        : `Photos: ${images.length}.\nList the foods and drinks in these photos.`,
    });
  } else {
    content.push({ type: 'text', text: `What the user had: ${text}` });
  }

  // Up to two tries inside one time budget, as in meal-scan: a try that errors or returns a reply
  // that fails the checks is retried if there is time left; a timeout is not retried.
  const deadline = Date.now() + MEAL_SCAN_TIMEOUT_MS;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const timeoutMs = deadline - Date.now();
    if (attempt === 2 && timeoutMs < MIN_RETRY_MS) break;

    const reply = await callClaude({
      model: MEAL_MODEL,
      system: MEAL_DISHES_SYSTEM,
      content,
      maxTokens: 2500,
      timeoutMs,
      refusalFallback: true,
    });
    if (reply === null) continue;

    const result = parseDishesReply(reply);
    if (result !== null) return Response.json(result);
    console.error('Dishes reply failed checks, attempt', attempt, reply.slice(0, 120));
  }
  return failed();
}
