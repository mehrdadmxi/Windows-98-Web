import {
  CfContext,
  createAdminToken,
  getAdminPassword,
  getAdminUsername,
  jsonResponse,
  sanitizeShortString,
  sha256Equal,
} from '../_shared';

export async function onRequestPost(context: CfContext): Promise<Response> {
  const envPass = getAdminPassword(context.env);
  if (!envPass) {
    return jsonResponse(
      {
        error: 'ADMIN_PASSWORD is not configured in Cloudflare Pages Variables and Secrets.',
      },
      503
    );
  }

  let body: { username?: unknown; password?: unknown } = {};
  try {
    body = (await context.request.json()) as { username?: unknown; password?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const expectedUser = getAdminUsername(context.env);
  const username = sanitizeShortString(body?.username, 64);
  const password = typeof body?.password === 'string' ? body.password : '';

  const [userOk, passOk] = await Promise.all([
    sha256Equal(username.toLowerCase(), expectedUser.toLowerCase()),
    sha256Equal(password, envPass),
  ]);

  if (!userOk || !passOk) {
    return jsonResponse({ error: 'Invalid administrator username or password.' }, 401);
  }

  const token = await createAdminToken(expectedUser, context.env);
  return jsonResponse({ token, username: expectedUser });
}
