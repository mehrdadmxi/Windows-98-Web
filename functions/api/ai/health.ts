import { CfContext, jsonResponse } from '../_shared';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const customReady = Boolean(
    context.env.AI_API_KEY?.trim() &&
      context.env.AI_BASE_URL?.trim() &&
      context.env.AI_MODEL?.trim()
  );
  const geminiReady = Boolean(context.env.GEMINI_API_KEY?.trim());
  const provider = customReady ? 'custom' : geminiReady ? 'gemini' : 'none';

  return jsonResponse({
    ok: true,
    configured: customReady || geminiReady,
    provider,
    models: customReady ? [context.env.AI_MODEL!.trim()] : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
    defaultModel: customReady ? context.env.AI_MODEL!.trim() : 'gemini-4-hydrogen',
  });
}
