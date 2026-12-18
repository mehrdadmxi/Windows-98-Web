import { CfContext, getAdminPassword, getAdminUsername, jsonResponse } from '../_shared';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const configuredViaEnv = Boolean(getAdminPassword(context.env));
  return jsonResponse({
    adminUsername: getAdminUsername(context.env),
    configuredViaEnv,
    needsSetup: false,
  });
}
