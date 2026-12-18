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

function resolveCustomChatUrl(rawBaseUrl: string): string | null {
  try {
    const parsed = new URL(rawBaseUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host === '::1' ||
      host === '[::1]' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^0\./.test(host)
    ) {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = cleanPath.endsWith('/chat/completions')
      ? cleanPath
      : `${cleanPath}/chat/completions`;
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractOpenAiReply(data: {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
}): string {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part) => part && typeof part.text === 'string')
      .map((part) => part.text!.trim())
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

export async function onRequestPost(context: CfContext): Promise<Response> {
  const customApiKey = context.env.AI_API_KEY?.trim() || '';
  const customBaseUrl = context.env.AI_BASE_URL?.trim() || '';
  const customModel = context.env.AI_MODEL?.trim() || '';
  const geminiApiKey = context.env.GEMINI_API_KEY?.trim() || '';

  const useCustom = Boolean(customApiKey || customBaseUrl);
  if (useCustom && (!customApiKey || !customBaseUrl || !customModel)) {
    return jsonResponse(
      {
        error:
          'Custom AI provider is incomplete. Set AI_API_KEY, AI_BASE_URL, and AI_MODEL in Cloudflare Pages Variables and Secrets.',
      },
      503
    );
  }

  if (!useCustom && !geminiApiKey) {
    return jsonResponse(
      {
        error:
          'AI is not configured yet. Set GEMINI_API_KEY, or set AI_API_KEY + AI_BASE_URL + AI_MODEL in Cloudflare Pages Variables and Secrets.',
      },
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

  const recent = validMessages.slice(-14);

  if (useCustom) {
    const endpoint = resolveCustomChatUrl(customBaseUrl);
    if (!endpoint) {
      return jsonResponse(
        { error: 'AI_BASE_URL must be a valid public https:// URL.' },
        503
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customApiKey}`,
        },
        body: JSON.stringify({
          model: customModel,
          messages: [
            { role: 'system', content: SYSTEM_INSTRUCTION },
            ...recent.map((m) => ({ role: m.role, content: m.text })),
          ],
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
        error?: { message?: string } | string;
      };

      if (!res.ok) {
        const errMsg =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.message || `AI API returned HTTP ${res.status}.`;
        return jsonResponse(
          { error: errMsg },
          res.status >= 400 && res.status < 600 ? res.status : 502
        );
      }

      const reply = extractOpenAiReply(data);
      if (!reply) {
        return jsonResponse({ error: 'The AI model returned an empty response.' }, 502);
      }

      return jsonResponse({ reply, model: customModel });
    } catch {
      return jsonResponse({ error: 'Failed to reach the configured AI API service.' }, 502);
    } finally {
      clearTimeout(timer);
    }
  }

  const requestedModel = typeof body.model === 'string' ? body.model : DEFAULT_MODEL;
  const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;
  const input =
    recent.length === 1
      ? recent[0].text
      : recent.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n\n');

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey,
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
