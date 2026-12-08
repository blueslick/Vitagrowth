// Shared server-only helper for the Claude routes (Track A, Dan).
// Plain fetch to the Messages API, so no extra npm package.
// Returns the reply text, or null on no key, timeout, HTTP error or empty reply.
// Callers always have a stored fallback for null.
import { CLAUDE_TIMEOUT_MS } from '@/lib/prompts';

export type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

export type ContentBlock =
  | { type: 'text'; text: string }
  | {
      type: 'image';
      source: { type: 'base64'; media_type: ImageMediaType; data: string };
    };

export async function callClaude(opts: {
  model: string;
  system: string;
  content: ContentBlock[];
  maxTokens: number;
  // Sonnet 5.5 and Haiku 5.5 think by default, and thinking counts toward maxTokens.
  // Low effort keeps these short jobs fast and leaves room for the answer.
  effort?: 'low' | 'medium' | 'high';
  // How long this call may run. Defaults to CLAUDE_TIMEOUT_MS.
  timeoutMs?: number;
  // On a safety refusal, let the API re-run the same request on a fallback model
  // (server-side fallbacks, beta). Only the Sonnet 5.5 meal route turns this on.
  refusalFallback?: boolean;
}): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    console.error('ANTHROPIC_API_KEY is not set; using the stored fallback');
    return null;
  }

  const headers: Record<string, string> = {
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
    'content-type': 'application/json',
  };
  const body: Record<string, unknown> = {
    model: opts.model,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: [{ role: 'user', content: opts.content }],
    output_config: { effort: opts.effort ?? 'low' },
  };
  if (opts.refusalFallback) {
    headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    body.fallbacks = 'default';
  }

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? CLAUDE_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error('Claude API error', res.status, await res.text().catch(() => ''));
      return null;
    }
    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
      stop_reason?: string;
    };
    if (data.stop_reason && data.stop_reason !== 'end_turn') {
      console.error('Claude stopped early:', data.stop_reason);
    }
    const blocks = data.content ?? [];
    const text = blocks
      .filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('')
      .trim();
    if (text === '') {
      console.error('Claude reply had no text', data.stop_reason, blocks.map((b) => b.type));
      return null;
    }
    return text;
  } catch (err) {
    console.error('Claude call failed', err instanceof Error ? err.name : err);
    return null;
  }
}

// Accepts raw base64 or a data URL. Returns the bare base64 and its media type,
// or null when the image type is not one Claude accepts.
export function parseImage(input: string): { data: string; mediaType: ImageMediaType } | null {
  let data = input.trim();
  let declared: string | undefined;
  const m = /^data:([^;]+);base64,/.exec(data);
  if (m) {
    declared = m[1];
    data = data.slice(m[0].length);
  }
  const allowed: ImageMediaType[] = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (declared && allowed.includes(declared as ImageMediaType)) {
    return { data, mediaType: declared as ImageMediaType };
  }
  // No usable prefix: sniff the first bytes.
  if (data.startsWith('/9j/')) return { data, mediaType: 'image/jpeg' };
  if (data.startsWith('iVBORw0KGgo')) return { data, mediaType: 'image/png' };
  if (data.startsWith('R0lGOD')) return { data, mediaType: 'image/gif' };
  if (data.startsWith('UklGR')) return { data, mediaType: 'image/webp' };
  return null;
}
