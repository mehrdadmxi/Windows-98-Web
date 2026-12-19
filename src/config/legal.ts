/**
 * Central configuration for public legal pages (/privacy and /terms).
 * Set VITE_SUPPORT_EMAIL in your environment (or Cloudflare Pages Variables)
 * or replace the fallback string below with your support email address.
 */
export const SUPPORT_EMAIL: string =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() ||
  'support@example.com';

export const LEGAL_LAST_UPDATED = '۱۹ دسامبر ۲۰۲۶';

export function isValidSupportEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Navigates to an in-app route (such as /privacy, /terms, or /) without losing SPA state.
 * Standard <a href="..."> fallback still handles new-tab and direct server loads.
 */
export function navigateToPath(
  path: string,
  event?: {
    preventDefault: () => void;
    metaKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    button?: number;
  }
): void {
  if (
    event &&
    (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (event.button !== undefined && event.button !== 0))
  ) {
    return;
  }
  event?.preventDefault();
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function normalizeRoutePath(rawPath: string): string {
  const cleaned = rawPath.replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}
