import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

/**
 * OAuth scopes configured for Google Drive Personal Storage.
 * Kept in exact sync with the applet's approved OAuth configuration.
 */
export const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// Flag to avoid premature auth-failure emission during an active popup sign-in.
let isSigningIn = false;
// Access token is strictly cached in memory only — never written to localStorage or sessionStorage.
let cachedAccessToken: string | null = null;
let authSource: 'firebase' | 'gis' | null = null;

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export interface AuthDiagnosticResult {
  hostname: string;
  isAuthorizedDomain: boolean | null;
  configReachable: boolean;
  isMobileOrCustomTab: boolean;
}

// Public Google OAuth 2.0 Web Client ID (no secret) registered for the user's production domains.
const CUSTOM_DOMAIN_OAUTH_CLIENT_ID =
  '956849178855-8imfsrpqpvlk7lanck23qdm472ieet78.apps.googleusercontent.com';

const CUSTOM_DOMAIN_OAUTH_HOSTS = new Set([
  'windows-98-web.pages.dev',
  'www.windowsweb.ir',
  'windowsweb.ir',
  'windowsweb.ai.studio',
]);

function resolveDirectOAuthClientId(): string {
  const envClientId = (import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID || '').trim();
  if (envClientId) return envClientId;

  const hostname = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
  if (CUSTOM_DOMAIN_OAUTH_HOSTS.has(hostname)) {
    return CUSTOM_DOMAIN_OAUTH_CLIENT_ID;
  }

  return (firebaseConfig as { oAuthClientId?: string }).oAuthClientId || CUSTOM_DOMAIN_OAUTH_CLIENT_ID;
}

export function getGoogleOAuthPublicInfo(): {
  projectId: string;
  authDomain: string;
  oAuthClientId: string;
  origin: string;
} {
  return {
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    oAuthClientId: resolveDirectOAuthClientId(),
    origin: typeof window !== 'undefined' ? window.location.origin : '',
  };
}

export function isLikelyMobileOrEmbeddedBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|wv\)|FBAN|FBAV|Instagram|Line\/|Twitter/i.test(ua);
}

function hostnameMatchesAuthorizedDomain(hostname: string, authorizedDomains: string[]): boolean {
  const host = hostname.toLowerCase();
  return authorizedDomains.some((raw) => {
    const entry = raw.trim().toLowerCase();
    if (!entry) return false;
    if (entry.startsWith('chrome-extension://')) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(entry)) {
      return host === entry;
    }
    return host === entry || host.endsWith(`.${entry}`);
  });
}

/**
 * Performs a lightweight, read-only check of Firebase authorized domains using the
 * public web config when a sign-in popup fails, so the UI can show the real cause
 * instead of a generic cancellation message.
 */
export async function diagnoseGoogleAuthIssue(): Promise<AuthDiagnosticResult> {
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isMobileOrCustomTab = isLikelyMobileOrEmbeddedBrowser();

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=${encodeURIComponent(
      firebaseConfig.apiKey
    )}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) {
      return {
        hostname,
        isAuthorizedDomain: null,
        configReachable: false,
        isMobileOrCustomTab,
      };
    }
    const data = (await res.json()) as { authorizedDomains?: string[] };
    const domains = Array.isArray(data.authorizedDomains) ? data.authorizedDomains : [];
    const authorized = hostname ? hostnameMatchesAuthorizedDomain(hostname, domains) : null;
    return {
      hostname,
      isAuthorizedDomain: authorized,
      configReachable: true,
      isMobileOrCustomTab,
    };
  } catch {
    return {
      hostname,
      isAuthorizedDomain: null,
      configReachable: false,
      isMobileOrCustomTab,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

let gisScriptPromise: Promise<void> | null = null;

export function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In requires a browser environment.'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisScriptPromise = null;
          reject(new Error('Unable to load Google Sign-In script. Check your network or VPN.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Unable to load Google Sign-In script. Check your network or VPN.'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        authSource = 'firebase';
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn && authSource !== 'gis') {
        cachedAccessToken = null;
        authSource = null;
        onAuthFailure?.();
      }
    } else if (authSource !== 'gis') {
      cachedAccessToken = null;
      authSource = null;
      onAuthFailure?.();
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google Drive access token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    authSource = 'firebase';
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

/**
 * Fallback client-side OAuth token request via Google Identity Services.
 * Used only when the user explicitly clicks the fallback after Firebase's
 * auth handler popup fails (for example inside mobile Chrome Custom Tabs or
 * when identitytoolkit.googleapis.com is blocked inside the handler window).
 * Access tokens remain strictly in memory only.
 */
export async function googleDirectSignIn(): Promise<{ user: User | null; accessToken: string }> {
  const clientId = resolveDirectOAuthClientId();
  if (!clientId) {
    throw new Error('Google OAuth client ID is missing from configuration.');
  }

  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Sign-In could not initialize in this browser.');
  }

  isSigningIn = true;
  try {
    const accessToken = await new Promise<string>((resolve, reject) => {
      let settled = false;
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPES.join(' '),
        callback: (response) => {
          if (settled) return;
          settled = true;
          if (response.error || !response.access_token) {
            const err = new Error(
              response.error_description || response.error || 'Google Sign-In did not return an access token.'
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

    cachedAccessToken = accessToken;
    authSource = 'gis';
    return { user: null, accessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function getAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export function clearCachedAccessToken(): void {
  cachedAccessToken = null;
  authSource = null;
}

export async function googleLogout(): Promise<void> {
  const tokenToRevoke = authSource === 'gis' ? cachedAccessToken : null;
  cachedAccessToken = null;
  authSource = null;
  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke);
    } catch {
      // Non-fatal cleanup error.
    }
  }
  await auth.signOut();
}

