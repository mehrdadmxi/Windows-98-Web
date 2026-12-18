import { CfContext, jsonResponse } from '../_shared';

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
const DEFAULT_MODEL = 'gemini-4-hydrogen';

const SYSTEM_INSTRUCTION = [
  'You are PixelBot, a friendly retro AI assistant built right into a browser-based Windows 98 / Windows 2000 desktop simulator.',
  'Reply in the exact same language as the user (if the user writes in Persian / Farsi, answer naturally and clearly in fluent Persian; if English, answer in English).',
  'Keep replies helpful, accurate, concise, and easy to read in a classic desktop chat window.',
  'Use clean plain text or short lists when helpful; avoid overly long walls of text.',
].join(' ');

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function onRequestPost(context: CfContext): Promise<Response> {
  const apiKey = context.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY is not configured in Cloudflare Pages Variables and Secrets.' },
      503
    );
  }

  let body: { messages?: unknown; model?: unknown } = {};
  try {
    body = (await context.request.json()) as { messages?: unknown; model?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!Array.isArray(body?.messages) || body.messages.length === 0) {
    return jsonResponse({ error: 'Please provide at least one message.' }, 400);
  }

  const validMessages: ChatTurn[] = [];
  for (const item of body.messages) {
    if (!item || typeof item !== 'object') continue;
    const m = item as { role?: unknown; text?: unknown };
    if ((m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim()) {
      validMessages.push({ role: m.role, text: m.text.trim().slice(0, 4000) });
    }
  }

  if (validMessages.length === 0 || validMessages[validMessages.length - 1].role !== 'user') {
    return jsonResponse({ error: 'Invalid conversation payload.' }, 400);
  }

  const requestedModel = typeof body.model === 'string' ? body.model : DEFAULT_MODEL;
  const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;
  const recent = validMessages.slice(-14);
  const input =
    recent.length === 1
      ? recent[0].text
      : recent.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n\n');

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        model,
        input,
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      output_text?: string;
      outputs?: Array<{ type?: string; text?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return jsonResponse(
        { error: data?.error?.message || `Gemini API returned HTTP ${res.status}.` },
        res.status >= 400 && res.status < 600 ? res.status : 502
      );
    }

    const reply =
      data.output_text?.trim() ||
      data.outputs?.find((o) => o.type === 'text' && o.text)?.text?.trim() ||
      '';

    if (!reply) {
      return jsonResponse({ error: 'The AI model returned an empty response.' }, 502);
    }

    return jsonResponse({ reply, model });
  } catch {
    return jsonResponse({ error: 'Failed to reach the Gemini API service.' }, 502);
  }
}
