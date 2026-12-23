import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  diagnoseGoogleAuthIssue,
  getGoogleOAuthPublicInfo,
  loadGisScript,
} from '../utils/googleAuth';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface ArcadeAuthDiagnostics {
  hostname: string;
  online: boolean;
  isAuthorizedDomain: boolean | null;
  identityToolkitReachable: boolean;
  authHandlerReachable: boolean;
  gsiReachable: boolean;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

async function probeEndpointNoCors(url: string, timeoutMs = 4500): Promise<boolean> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(url, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Checks reachability of Firebase Auth endpoints from the user's current browser
 * and network so we can explain exact root causes behind auth/network-request-failed.
 */
export async function diagnoseArcadeAuthNetwork(): Promise<ArcadeAuthDiagnostics> {
  const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  const authHandlerUrl = `https://${firebaseConfig.authDomain}/__/auth/iframe`;
  const [projectDiag, authHandlerReachable, gsiReachable] = await Promise.all([
    diagnoseGoogleAuthIssue(),
    probeEndpointNoCors(authHandlerUrl),
    probeEndpointNoCors('https://accounts.google.com/gsi/client'),
  ]);
  return {
    hostname: projectDiag.hostname,
    online,
    isAuthorizedDomain: projectDiag.isAuthorizedDomain,
    identityToolkitReachable: projectDiag.configReachable,
    authHandlerReachable,
    gsiReachable,
  };
}

function isNetworkAuthError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';
  return code === 'auth/network-request-failed' || raw.includes('auth/network-request-failed');
}

export async function arcadeGoogleSignIn() {
  const basicProvider = new GoogleAuthProvider();
  basicProvider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, basicProvider, browserPopupRedirectResolver);
    return result.user;
  } catch (err) {
    // One quick automatic retry for transient TLS / proxy / popup hiccups
    if (isNetworkAuthError(err)) {
      await new Promise((r) => window.setTimeout(r, 400));
      const retryResult = await signInWithPopup(auth, basicProvider, browserPopupRedirectResolver);
      return retryResult.user;
    }
    throw err;
  }
}

/**
 * Direct Google Identity Services fallback for Online Arcade.
 * Requests identity scopes only (openid email profile — zero Drive scopes) and
 * exchanges the in-memory token with Firebase Auth, bypassing firebaseapp.com/__/auth/iframe.
 */
export async function arcadeDirectGoogleSignIn() {
  const { oAuthClientId } = getGoogleOAuthPublicInfo();
  if (!oAuthClientId) {
    throw new Error('Google OAuth client ID is not configured.');
  }

  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Sign-In could not initialize in this browser.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const client = oauth2.initTokenClient({
      client_id: oAuthClientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (settled) return;
        settled = true;
        if (response.error || !response.access_token) {
          const err = new Error(
            response.error_description || response.error || 'Google Sign-In did not return a token.'
          ) as Error & { code?: string };
          err.code = response.error || 'gis/no-token';
          reject(err);
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (error) => {
        if (settled) return;
        settled = true;
        const err = new Error(
          error.message ||
            (error.type === 'popup_closed'
              ? 'Sign-in window was closed before completing.'
              : 'Google Sign-In window could not be opened.')
        ) as Error & { code?: string };
        err.code = error.type ? `gis/${error.type}` : 'gis/error';
        reject(err);
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });

  const credential = GoogleAuthProvider.credential(null, accessToken);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

export async function arcadeSignOut() {
  await auth.signOut();
}
