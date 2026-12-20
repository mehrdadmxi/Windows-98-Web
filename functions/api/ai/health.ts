import { CfContext, jsonResponse } from '../_shared';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const customModel = context.env.AI_MODEL?.trim() || '';
  const customReady = Boolean(
    context.env.AI_API_KEY?.trim() &&
      context.env.AI_BASE_URL?.trim() &&
      customModel
  );
  const geminiReady = Boolean(context.env.GEMINI_API_KEY?.trim());
  const workersAiReady = Boolean(context.env.AI && typeof context.env.AI.run === 'function');

  const provider = customReady
    ? 'custom'
    : geminiReady
      ? 'gemini'
      : workersAiReady
        ? 'workers-ai'
        : 'free-public';

  const models = customReady
    ? [customModel]
    : geminiReady
      ? ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']
      : workersAiReady
        ? ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct']
        : ['pollinations-free'];

  const defaultModel = customReady
    ? customModel
    : geminiReady
      ? 'gemini-4-hydrogen'
      : workersAiReady
        ? '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
        : 'pollinations-free';

  return jsonResponse({
    ok: true,
    configured: true,
    provider,
    models,
    defaultModel,
  });
}

