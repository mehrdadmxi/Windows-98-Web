import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppId, WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { getProfileStorageKey } from '../../utils/userProfiles';
import {
  BrowserBookmark,
  InstalledWebApp,
  SiteMetadata,
  WEB_APPS_CHANGED_EVENT,
  WEB_APP_CATALOG,
  WEB_APP_CATEGORIES,
  fetchSiteMetadata,
  getFaviconForUrl,
  getHostLabel,
  getKnownSiteMetadataSync,
  installWebApp,
  invalidateSiteMetadataCache,
  isInternalPortalUrl,
  isSafeHttpUrl,
  loadBookmarks,
  loadBrowserHistory,
  loadInstalledWebApps,
  normalizeWebUrl,
  preconnectOrigin,
  saveBookmarks,
  saveBrowserHistory,
  seedSiteMetadataCache,
  uninstallWebApp,
  updateInstalledWebApp,
} from '../../utils/webApps';

const RETRO_DIRECTORY = [
  { title: 'Welcome Portal (1998)', url: 'home://welcome' },
  { title: 'Installed Web Apps Manager', url: 'app://installed' },
  { title: 'WebSearch 98 Directory', url: 'search://web' },
  { title: 'GeoCities Retro Fanpage', url: 'web://geocities.98' },
  { title: 'Classic Arcade Hub', url: 'web://arcade.98' },
  { title: 'Visitor Guestbook', url: 'web://guestbook.98' },
  { title: 'RetroByte Tech News', url: 'web://technews.98' },
  { title: 'Cosmic Space Archive', url: 'web://space.98' },
  { title: 'Wallpaper Gallery', url: 'web://gallery.98' },
  { title: 'Weather Channel 98', url: 'web://weather.98' },
];

const GB_KEY = 'win98_ie_guestbook_v1';

interface GuestEntry {
  name: string;
  msg: string;
  date: string;
}

type TabViewMode = 'auto' | 'frame' | 'reader';

interface ReaderBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote';
  text: string;
}

interface ReaderLink {
  text: string;
  url: string;
}

interface ReaderImage {
  src: string;
  alt: string;
}

interface ReaderPayload {
  url: string;
  domain: string;
  title: string;
  siteName: string;
  description: string;
  iconUrl: string;
  heroImage: string;
  embeddable: boolean;
  frameBlockReason?: string;
  reachable: boolean;
  statusCode: number;
  dir: 'rtl' | 'ltr';
  blocks: ReaderBlock[];
  links: ReaderLink[];
  images: ReaderImage[];
}

interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  iconUrl: string;
  source: 'web' | 'wiki-fa' | 'wiki-en';
}

function safeDecodeQuery(url: string): string {
  const raw = (url.split('?q=')[1] || '').split('&')[0] || '';
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

interface BrowserTab {
  id: string;
  history: string[];
  histIdx: number;
  reloadKey: number;
  loading: boolean;
  title?: string;
  viewMode: TabViewMode;
}

interface InstallDraft {
  url: string;
  editableUrl: boolean;
  name: string;
  description: string;
  iconUrl: string;
  openMode: 'window' | 'external';
  pinnedToDesktop: boolean;
  embeddable: boolean;
  frameBlockReason?: string;
  manifestDetected: boolean;
  fetching: boolean;
  error?: string;
}

function loadGuestbook(): GuestEntry[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(GB_KEY));
    if (raw) return JSON.parse(raw) as GuestEntry[];
  } catch {
    // ignore storage errors
  }
  return [
    { name: 'CyberSurfer98', msg: 'Awesome site! Love the teal background!', date: '06/25/1998' },
    { name: 'PixelWizard', msg: 'Signed your guestbook from Netscape Navigator!', date: '06/24/1998' },
  ];
}

function createTab(initialUrl: string, viewMode: TabViewMode = 'auto'): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    history: [initialUrl],
    histIdx: 0,
    reloadKey: 0,
    loading: isSafeHttpUrl(initialUrl),
    viewMode,
  };
}

function getTabLabel(url: string, installedApps: InstalledWebApp[], customTitle?: string): string {
  if (customTitle) return customTitle;
  if (url === 'home://welcome') return 'Welcome';
  if (url === 'app://installed') return 'Installed Apps';
  if (url.startsWith('search://web')) return 'WebSearch';
  if (url === 'web://geocities.98') return 'GeoCities';
  if (url === 'web://arcade.98') return 'Arcade Hub';
  if (url === 'web://guestbook.98') return 'Guestbook';
  if (url === 'web://technews.98') return 'RetroByte';
  if (url === 'web://space.98') return 'Space Archive';
  if (url === 'web://gallery.98') return 'Wallpapers';
  if (url === 'web://weather.98') return 'Weather 98';
  if (isSafeHttpUrl(url)) {
    const match = installedApps.find((a) => a.url.toLowerCase() === url.toLowerCase());
    if (match) return match.name;
    return getHostLabel(url);
  }
  return 'Page';
}

const persistentReaderCache = new Map<string, ReaderPayload>();
const persistentSearchCache = new Map<string, WebSearchResult[]>();
const readerPrefetchInFlight = new Set<string>();
const MAX_CLIENT_CACHE = 50;

function saveClientCache<T>(map: Map<string, T>, key: string, value: T): void {
  if (map.size >= MAX_CLIENT_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

function prefetchReaderUrl(url: string): void {
  if (!isSafeHttpUrl(url)) return;
  preconnectOrigin(url);
  if (persistentReaderCache.has(url) || readerPrefetchInFlight.has(url)) return;
  readerPrefetchInFlight.add(url);
  fetch(`/api/web/reader?url=${encodeURIComponent(url)}`)
    .then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as ReaderPayload & { error?: string };
      if (data && !data.error && data.url) {
        saveClientCache(persistentReaderCache, url, data);
        saveClientCache(persistentReaderCache, data.url, data);
        seedSiteMetadataCache({
          url: data.url,
          title: data.title,
          description: data.description,
          iconUrl: data.iconUrl,
          embeddable: data.embeddable,
          frameBlockReason: data.frameBlockReason,
          reachable: data.reachable,
        });
      }
    })
    .catch(() => {
      // silent prefetch failure
    })
    .finally(() => {
      readerPrefetchInFlight.delete(url);
    });
}

const SafeSiteIcon: React.FC<{ src?: string; size?: number; className?: string }> = ({
  src,
  size = 20,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed && isSafeHttpUrl(src)) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-contain shrink-0 rounded-[4px] bg-white border border-black/10 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return <Win98Icon name="ie" size={size} />;
};

export const InternetExplorerApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const homeUrl = useOSStore((s) => s.preferences.internetHomeUrl || 'home://welcome');
  const openApp = useOSStore((s) => s.openApp);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const closeWindow = useOSStore((s) => s.closeWindow);
  const desktopIcons = useOSStore((s) => s.desktopIcons);
  const addDesktopShortcut = useOSStore((s) => s.addDesktopShortcut);
  const removeDesktopIcon = useOSStore((s) => s.removeDesktopIcon);

  const initialUrl = useMemo(() => {
    const raw = win.params?.url;
    if (typeof raw === 'string' && (isInternalPortalUrl(raw) || isSafeHttpUrl(raw))) {
      return raw;
    }
    return homeUrl;
  }, [win.params?.url, homeUrl]);

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createTab(initialUrl)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || '');
  const [address, setAddress] = useState(initialUrl);
  const [sidePanel, setSidePanel] = useState<'none' | 'favorites' | 'history'>('none');
  const [bookmarks, setBookmarks] = useState<BrowserBookmark[]>(() => loadBookmarks());
  const [globalHistory, setGlobalHistory] = useState<string[]>(() => loadBrowserHistory());
  const [installedApps, setInstalledApps] = useState<InstalledWebApp[]>(() => loadInstalledWebApps());
  const [searchQuery, setSearchQuery] = useState('');
  const [guestEntries, setGuestEntries] = useState<GuestEntry[]>(loadGuestbook);
  const [gbName, setGbName] = useState('');
  const [gbMsg, setGbMsg] = useState('');
  const [siteMetaCache, setSiteMetaCache] = useState<Record<string, SiteMetadata>>({});
  const [installDraft, setInstallDraft] = useState<InstallDraft | null>(null);
  const [confirmUninstallId, setConfirmUninstallId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [catalogCategory, setCatalogCategory] = useState<string>('All');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogModeFilter, setCatalogModeFilter] = useState<'all' | 'window' | 'external'>('all');
  const [readerCache, setReaderCache] = useState<Record<string, ReaderPayload>>(() =>
    Object.fromEntries(persistentReaderCache.entries())
  );
  const [readerLoading, setReaderLoading] = useState<Record<string, boolean>>({});
  const [readerError, setReaderError] = useState<Record<string, string>>({});
  const [searchResultsCache, setSearchResultsCache] = useState<Record<string, WebSearchResult[]>>(() =>
    Object.fromEntries(persistentSearchCache.entries())
  );
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const lastParamUrlRef = useRef<string | undefined>(win.params?.url);
  const hoverPrefetchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hoverPrefetchTimerRef.current !== null) {
        window.clearTimeout(hoverPrefetchTimerRef.current);
      }
    };
  }, []);

  const scheduleHoverPrefetch = (url: string, withReader = false) => {
    if (!isSafeHttpUrl(url)) return;
    preconnectOrigin(url);
    if (!withReader || persistentReaderCache.has(url)) return;
    if (hoverPrefetchTimerRef.current !== null) {
      window.clearTimeout(hoverPrefetchTimerRef.current);
    }
    hoverPrefetchTimerRef.current = window.setTimeout(() => {
      prefetchReaderUrl(url);
    }, 180);
  };

  const cancelHoverPrefetch = () => {
    if (hoverPrefetchTimerRef.current !== null) {
      window.clearTimeout(hoverPrefetchTimerRef.current);
      hoverPrefetchTimerRef.current = null;
    }
  };

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const currentUrl = activeTab.history[activeTab.histIdx];
  const currentSiteMeta = isSafeHttpUrl(currentUrl)
    ? siteMetaCache[currentUrl] || getKnownSiteMetadataSync(currentUrl)
    : undefined;
  const activeSearchQuery = currentUrl.startsWith('search://web') ? safeDecodeQuery(currentUrl) : '';
  const activeViewMode: 'frame' | 'reader' =
    activeTab.viewMode === 'reader'
      ? 'reader'
      : activeTab.viewMode === 'frame'
        ? 'frame'
        : currentSiteMeta?.embeddable === false
          ? 'reader'
          : 'frame';
  const currentReader = isSafeHttpUrl(currentUrl) ? readerCache[currentUrl] : undefined;
  const isCurrentReaderLoading = isSafeHttpUrl(currentUrl) ? Boolean(readerLoading[currentUrl]) : false;
  const currentReaderError = isSafeHttpUrl(currentUrl) ? readerError[currentUrl] : undefined;

  useEffect(() => {
    const sync = () => setInstalledApps(loadInstalledWebApps());
    window.addEventListener(WEB_APPS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(WEB_APPS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = setTimeout(() => setStatusNotice(null), 3500);
    return () => clearTimeout(t);
  }, [statusNotice]);

  // If another app launches IE with a new URL param, open it in a tab
  useEffect(() => {
    const nextParamUrl = win.params?.url;
    if (
      typeof nextParamUrl === 'string' &&
      nextParamUrl !== lastParamUrlRef.current &&
      (isInternalPortalUrl(nextParamUrl) || isSafeHttpUrl(nextParamUrl))
    ) {
      lastParamUrlRef.current = nextParamUrl;
      const newTab = createTab(nextParamUrl);
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
      setAddress(nextParamUrl);
    }
  }, [win.params?.url]);

  // Keep address bar synced when switching tabs
  useEffect(() => {
    setAddress(currentUrl);
  }, [activeTabId, currentUrl]);

  // Fetch safe metadata/embeddability status for real HTTP/HTTPS URLs (skipped when Reader View is active)
  useEffect(() => {
    if (!isSafeHttpUrl(currentUrl)) return;
    preconnectOrigin(currentUrl);
    if (siteMetaCache[currentUrl] || activeViewMode === 'reader') return;
    const syncMeta = getKnownSiteMetadataSync(currentUrl);
    if (syncMeta) {
      setSiteMetaCache((prev) => ({ ...prev, [currentUrl]: syncMeta }));
      return;
    }
    let cancelled = false;
    void fetchSiteMetadata(currentUrl).then((meta) => {
      if (cancelled) return;
      setSiteMetaCache((prev) => ({ ...prev, [currentUrl]: meta }));
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTab.id && tab.history[tab.histIdx] === currentUrl
            ? { ...tab, title: meta.title || getHostLabel(currentUrl) }
            : tab
        )
      );
    });
    return () => {
      cancelled = true;
    };
  }, [currentUrl, siteMetaCache, activeTab.id, activeViewMode]);

  // Keep search input synced when navigating to search://web?q=...
  useEffect(() => {
    if (currentUrl.startsWith('search://web')) {
      setSearchQuery(activeSearchQuery);
    }
  }, [currentUrl, activeSearchQuery]);

  // Fetch live web search results (DuckDuckGo HTML + Wikipedia FA/EN)
  useEffect(() => {
    if (!currentUrl.startsWith('search://web') || !activeSearchQuery) {
      setSearchLoading(false);
      setSearchError(null);
      return;
    }
    if (searchResultsCache[activeSearchQuery]) {
      setSearchLoading(false);
      setSearchError(null);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    setSearchError(null);
    fetch(`/api/web/search?q=${encodeURIComponent(activeSearchQuery)}`)
      .then(async (res) => {
        const data = (await res.json()) as { results?: WebSearchResult[]; error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setSearchError(data.error || 'Could not reach search service right now.');
          return;
        }
        const nextResults = Array.isArray(data.results) ? data.results : [];
        if (nextResults.length > 0) {
          saveClientCache(persistentSearchCache, activeSearchQuery, nextResults);
        }
        setSearchResultsCache((prev) => ({
          ...prev,
          [activeSearchQuery]: nextResults,
        }));
      })
      .catch(() => {
        if (!cancelled) setSearchError('Could not reach live web search right now.');
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUrl, activeSearchQuery, searchResultsCache]);

  // Fetch Safe In-Site Reader View JSON whenever a site blocks framing or user picks Reader mode
  useEffect(() => {
    if (!isSafeHttpUrl(currentUrl) || activeViewMode !== 'reader') return;
    if (readerCache[currentUrl]) return;
    const warmCached = persistentReaderCache.get(currentUrl);
    if (warmCached) {
      setReaderCache((prev) => ({ ...prev, [currentUrl]: warmCached }));
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTab.id && tab.history[tab.histIdx] === currentUrl
            ? { ...tab, title: warmCached.title || getHostLabel(currentUrl), loading: false }
            : tab
        )
      );
      return;
    }
    if (readerLoading[currentUrl] || readerError[currentUrl]) return;
    let cancelled = false;
    setReaderLoading((prev) => ({ ...prev, [currentUrl]: true }));
    setReaderError((prev) => {
      const next = { ...prev };
      delete next[currentUrl];
      return next;
    });
    fetch(`/api/web/reader?url=${encodeURIComponent(currentUrl)}`)
      .then(async (res) => {
        const data = (await res.json()) as ReaderPayload & { error?: string };
        if (cancelled) return;
        if (!res.ok || data.error) {
          setReaderError((prev) => ({
            ...prev,
            [currentUrl]: data.error || 'Could not load a reader preview for this page.',
          }));
          return;
        }
        saveClientCache(persistentReaderCache, currentUrl, data);
        saveClientCache(persistentReaderCache, data.url, data);
        const derivedMeta: SiteMetadata = {
          url: data.url,
          title: data.title,
          description: data.description,
          iconUrl: data.iconUrl,
          embeddable: data.embeddable,
          frameBlockReason: data.frameBlockReason,
          reachable: data.reachable,
        };
        seedSiteMetadataCache({ ...derivedMeta, url: currentUrl });
        setSiteMetaCache((prev) => ({ ...prev, [currentUrl]: derivedMeta }));
        setReaderCache((prev) => ({ ...prev, [currentUrl]: data }));
        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === activeTab.id && tab.history[tab.histIdx] === currentUrl
              ? { ...tab, title: data.title || getHostLabel(currentUrl), loading: false }
              : tab
          )
        );
      })
      .catch(() => {
        if (!cancelled) {
          setReaderError((prev) => ({
            ...prev,
            [currentUrl]: 'Failed to connect to the in-site reader service.',
          }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReaderLoading((prev) => ({ ...prev, [currentUrl]: false }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentUrl, activeViewMode, readerCache, readerLoading, readerError, activeTab.id]);

  const recordHistory = (url: string) => {
    if (!isInternalPortalUrl(url) && !isSafeHttpUrl(url)) return;
    setGlobalHistory((prev) => {
      const next = [url, ...prev.filter((u) => u !== url)].slice(0, 60);
      saveBrowserHistory(next);
      return next;
    });
  };

  const navigate = (raw: string, targetTabId?: string, preferredViewMode: TabViewMode = 'auto') => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    // Block unsafe schemes explicitly
    if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
      setStatusNotice('Blocked unsafe URL scheme. Only http:// and https:// links are allowed.');
      return;
    }

    let url = '';
    if (isInternalPortalUrl(trimmed)) {
      url = trimmed;
    } else if (/^https?:\/\//i.test(trimmed)) {
      const safe = normalizeWebUrl(trimmed);
      if (!safe) {
        setStatusNotice('Please enter a valid http:// or https:// address.');
        return;
      }
      url = safe;
    } else if (trimmed.includes('.') && !trimmed.includes(' ')) {
      const safe = normalizeWebUrl(trimmed);
      if (!safe) {
        setStatusNotice('Please enter a valid web address.');
        return;
      }
      url = safe;
    } else {
      url = `search://web?q=${encodeURIComponent(trimmed)}`;
    }

    if (isSafeHttpUrl(url)) {
      preconnectOrigin(url);
    }
    const tabId = targetTabId || activeTab.id;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== tabId) return t;
        const nextHistory = t.history.slice(0, t.histIdx + 1);
        nextHistory.push(url);
        return {
          ...t,
          history: nextHistory,
          histIdx: nextHistory.length - 1,
          loading: isSafeHttpUrl(url),
          title: undefined,
          viewMode: preferredViewMode,
        };
      })
    );
    if (tabId === activeTab.id) {
      setAddress(url);
    }
    recordHistory(url);
  };

  const setTabViewMode = (mode: TabViewMode) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, viewMode: mode } : t))
    );
  };

  const openNewTab = (url = 'home://welcome') => {
    const safeUrl = isInternalPortalUrl(url) || isSafeHttpUrl(url) ? url : 'home://welcome';
    const nextTab = createTab(safeUrl);
    setTabs((prev) => [...prev, nextTab]);
    setActiveTabId(nextTab.id);
    setAddress(safeUrl);
    recordHistory(safeUrl);
  };

  const closeTab = (tabId: string) => {
    if (tabs.length <= 1) {
      navigate('home://welcome', tabId);
      return;
    }
    const idx = tabs.findIndex((t) => t.id === tabId);
    const remaining = tabs.filter((t) => t.id !== tabId);
    setTabs(remaining);
    if (activeTabId === tabId) {
      const fallback = remaining[Math.max(0, idx - 1)] || remaining[0];
      setActiveTabId(fallback.id);
    }
  };

  const goBack = () => {
    if (activeTab.histIdx <= 0) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              histIdx: t.histIdx - 1,
              loading: isSafeHttpUrl(t.history[t.histIdx - 1]),
              viewMode: 'auto',
            }
          : t
      )
    );
  };

  const goForward = () => {
    if (activeTab.histIdx >= activeTab.history.length - 1) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              histIdx: t.histIdx + 1,
              loading: isSafeHttpUrl(t.history[t.histIdx + 1]),
              viewMode: 'auto',
            }
          : t
      )
    );
  };

  const reloadCurrentTab = () => {
    if (isSafeHttpUrl(currentUrl)) {
      invalidateSiteMetadataCache(currentUrl);
      persistentReaderCache.delete(currentUrl);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id ? { ...t, reloadKey: t.reloadKey + 1, loading: true } : t
        )
      );
      setSiteMetaCache((prev) => {
        const copy = { ...prev };
        delete copy[currentUrl];
        return copy;
      });
      setReaderCache((prev) => {
        const copy = { ...prev };
        delete copy[currentUrl];
        return copy;
      });
      setReaderError((prev) => {
        const copy = { ...prev };
        delete copy[currentUrl];
        return copy;
      });
    } else if (currentUrl.startsWith('search://web') && activeSearchQuery) {
      persistentSearchCache.delete(activeSearchQuery);
      setSearchResultsCache((prev) => {
        const copy = { ...prev };
        delete copy[activeSearchQuery];
        return copy;
      });
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, reloadKey: t.reloadKey + 1 } : t))
      );
    } else {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, reloadKey: t.reloadKey + 1 } : t))
      );
    }
  };

  const isBookmarked = bookmarks.some((b) => b.url.toLowerCase() === currentUrl.toLowerCase());

  const toggleBookmark = () => {
    if (isBookmarked) {
      const next = bookmarks.filter((b) => b.url.toLowerCase() !== currentUrl.toLowerCase());
      setBookmarks(next);
      saveBookmarks(next);
      setStatusNotice('Removed from Favorites.');
    } else {
      const title = getTabLabel(currentUrl, installedApps, activeTab.title);
      const iconUrl =
        currentSiteMeta?.iconUrl || (isSafeHttpUrl(currentUrl) ? getFaviconForUrl(currentUrl) : undefined);
      const next: BrowserBookmark[] = [
        { title, url: currentUrl, iconUrl, addedAt: Date.now() },
        ...bookmarks,
      ];
      setBookmarks(next);
      saveBookmarks(next);
      setStatusNotice(`Saved "${title}" to Favorites.`);
    }
  };

  const removeBookmark = (url: string) => {
    const next = bookmarks.filter((b) => b.url !== url);
    setBookmarks(next);
    saveBookmarks(next);
  };

  const clearHistory = () => {
    setGlobalHistory([]);
    saveBrowserHistory([]);
    setStatusNotice('Browsing history cleared.');
  };

  const openInstallModal = (preset?: {
    url?: string;
    name?: string;
    description?: string;
    iconUrl?: string;
    defaultOpenMode?: 'window' | 'external';
    editableUrl?: boolean;
  }) => {
    const rawUrl = preset?.url || (isSafeHttpUrl(currentUrl) ? currentUrl : '');
    const editableUrl = preset?.editableUrl ?? !rawUrl;
    const cached = rawUrl ? siteMetaCache[rawUrl] : undefined;
    const existing = rawUrl
      ? installedApps.find((a) => a.url.toLowerCase() === rawUrl.toLowerCase())
      : undefined;

    const initialDraft: InstallDraft = {
      url: rawUrl,
      editableUrl,
      name: existing?.name || preset?.name || cached?.title || (rawUrl ? getHostLabel(rawUrl) : ''),
      description: existing?.description || preset?.description || cached?.description || '',
      iconUrl: existing?.iconUrl || preset?.iconUrl || cached?.iconUrl || (rawUrl ? getFaviconForUrl(rawUrl) : ''),
      openMode:
        existing?.openMode ||
        preset?.defaultOpenMode ||
        (cached && !cached.embeddable ? 'external' : 'window'),
      pinnedToDesktop: existing ? existing.pinnedToDesktop : true,
      embeddable: cached?.embeddable ?? (preset?.defaultOpenMode !== 'external'),
      frameBlockReason: cached?.frameBlockReason,
      manifestDetected: Boolean(cached?.manifestUrl),
      fetching: Boolean(rawUrl && !cached),
    };

    setInstallDraft(initialDraft);

    if (rawUrl && !cached && isSafeHttpUrl(rawUrl)) {
      void inspectDraftUrl(rawUrl, Boolean(preset?.name || existing));
    }
  };

  const inspectDraftUrl = async (rawUrl: string, preserveName = false) => {
    const normalized = normalizeWebUrl(rawUrl);
    if (!normalized) {
      setInstallDraft((prev) =>
        prev ? { ...prev, fetching: false, error: 'Please enter a valid public http:// or https:// URL.' } : null
      );
      return;
    }

    setInstallDraft((prev) => (prev ? { ...prev, url: normalized, fetching: true, error: undefined } : null));
    const meta = await fetchSiteMetadata(normalized);
    setSiteMetaCache((prev) => ({ ...prev, [normalized]: meta }));

    setInstallDraft((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        url: meta.url || normalized,
        name: preserveName && prev.name.trim() ? prev.name : meta.title || getHostLabel(normalized),
        description: prev.description.trim() || meta.description || '',
        iconUrl: meta.iconUrl || prev.iconUrl || getFaviconForUrl(normalized),
        embeddable: meta.embeddable,
        frameBlockReason: meta.frameBlockReason,
        openMode: !meta.embeddable ? 'external' : prev.openMode,
        manifestDetected: Boolean(meta.manifestUrl),
        fetching: false,
      };
    });
  };

  const confirmInstall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!installDraft) return;
    const safeUrl = normalizeWebUrl(installDraft.url);
    if (!safeUrl) {
      setInstallDraft((prev) =>
        prev ? { ...prev, error: 'Please enter a valid public http:// or https:// URL.' } : null
      );
      return;
    }

    const saved = installWebApp({
      name: installDraft.name.trim() || getHostLabel(safeUrl),
      url: safeUrl,
      description: installDraft.description,
      iconUrl: installDraft.iconUrl,
      openMode: installDraft.openMode,
      pinnedToDesktop: installDraft.pinnedToDesktop,
    });

    if (!saved) {
      setInstallDraft((prev) =>
        prev ? { ...prev, error: 'Could not install this URL. Check the address and try again.' } : null
      );
      return;
    }

    if (installDraft.pinnedToDesktop) {
      addDesktopShortcut({
        label: saved.name,
        icon: 'ie',
        customIconUrl: saved.iconUrl,
        appId: 'web-app',
        params: {
          webAppId: saved.id,
          url: saved.url,
          title: saved.name,
          webAppIconUrl: saved.iconUrl,
        },
      });
    } else {
      const existingPin = desktopIcons.find(
        (ic) => ic.appId === 'web-app' && ic.params?.webAppId === saved.id
      );
      if (existingPin) removeDesktopIcon(existingPin.id);
    }

    setInstallDraft(null);
    setStatusNotice(`Installed "${saved.name}" — available in Start Menu${saved.pinnedToDesktop ? ' and Desktop' : ''}!`);
  };

  const launchInstalledApp = (app: InstalledWebApp) => {
    openApp('web-app', {
      webAppId: app.id,
      url: app.url,
      title: app.name,
      webAppIconUrl: app.iconUrl,
    });
  };

  const toggleDesktopPinForApp = (app: InstalledWebApp) => {
    const existingPin = desktopIcons.find(
      (ic) => ic.appId === 'web-app' && ic.params?.webAppId === app.id
    );
    if (existingPin) {
      removeDesktopIcon(existingPin.id);
      updateInstalledWebApp(app.id, { pinnedToDesktop: false });
      setStatusNotice(`Removed "${app.name}" from Desktop.`);
    } else {
      addDesktopShortcut({
        label: app.name,
        icon: 'ie',
        customIconUrl: app.iconUrl,
        appId: 'web-app',
        params: {
          webAppId: app.id,
          url: app.url,
          title: app.name,
          webAppIconUrl: app.iconUrl,
        },
      });
      updateInstalledWebApp(app.id, { pinnedToDesktop: true });
      setStatusNotice(`Pinned "${app.name}" to Desktop.`);
    }
  };

  const handleUninstallConfirmed = () => {
    if (!confirmUninstallId) return;
    const target = installedApps.find((a) => a.id === confirmUninstallId);
    const existingPin = desktopIcons.find(
      (ic) => ic.appId === 'web-app' && ic.params?.webAppId === confirmUninstallId
    );
    if (existingPin) removeDesktopIcon(existingPin.id);
    uninstallWebApp(confirmUninstallId);
    setConfirmUninstallId(null);
    if (target) setStatusNotice(`Uninstalled "${target.name}".`);
  };

  const signGuestbook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gbName.trim() || !gbMsg.trim()) return;
    const next = [
      { name: gbName.trim(), msg: gbMsg.trim(), date: new Date().toLocaleDateString() },
      ...guestEntries,
    ];
    setGuestEntries(next);
    try {
      localStorage.setItem(getProfileStorageKey(GB_KEY), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setGbName('');
    setGbMsg('');
  };

  const installedByCurrentUrl = isSafeHttpUrl(currentUrl)
    ? installedApps.find((a) => a.url.toLowerCase() === currentUrl.toLowerCase())
    : undefined;

  const renderPage = () => {
    if (currentUrl === 'home://welcome') {
      return (
        <div className="p-4 sm:p-5 bg-white text-black font-sans min-h-full space-y-4">
          {/* Header Banner */}
          <div className="bg-[#000080] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b-4 border-[#ffd700]">
            <div>
              <h1 className="text-[20px] font-bold tracking-tight font-serif">
                Internet Explorer · Web &amp; App Portal
              </h1>
              <p className="text-[11px] text-[#d0e8ff]">
                Browse real websites and install web applications directly to your Desktop &amp; Start Menu
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="win98-btn px-3 py-1 text-[11px] font-bold text-black"
                onClick={() => openInstallModal({ editableUrl: true })}
              >
                + Install Custom URL
              </button>
              <button
                type="button"
                className="win98-btn px-3 py-1 text-[11px] text-black"
                onClick={() => navigate('app://installed')}
              >
                Installed Apps ({installedApps.length})
              </button>
            </div>
          </div>

          {/* Quick Address / Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) navigate(searchQuery);
            }}
            className="flex gap-1.5 bg-[#f4f7fb] border border-[#808080] p-2.5"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="win98-sunken bg-white flex-1 px-2 py-1 text-[12px]"
              placeholder="Enter any website (e.g. wikipedia.org, excalidraw.com) or search the web..."
            />
            <button type="submit" className="win98-btn px-4 py-1 text-[11px] font-bold">
              Go / Search
            </button>
          </form>

          {/* Real Categorized Web Apps Directory */}
          {(() => {
            const q = catalogSearch.trim().toLowerCase();
            const filtered = WEB_APP_CATALOG.filter((item) => {
              if (catalogCategory !== 'All' && item.category !== catalogCategory) return false;
              if (catalogModeFilter !== 'all' && item.defaultOpenMode !== catalogModeFilter) return false;
              if (!q) return true;
              return (
                item.name.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q) ||
                item.url.toLowerCase().includes(q)
              );
            });

            const categoryCounts = new Map<string, number>();
            for (const c of WEB_APP_CATEGORIES) categoryCounts.set(c, 0);
            for (const item of WEB_APP_CATALOG) {
              categoryCounts.set(item.category, (categoryCounts.get(item.category) || 0) + 1);
            }

            const groupedCategories =
              catalogCategory === 'All'
                ? WEB_APP_CATEGORIES.filter((cat) => filtered.some((item) => item.category === cat))
                : [catalogCategory as (typeof WEB_APP_CATEGORIES)[number]];

            return (
              <div className="border border-[#808080] bg-[#f8fafc] p-3 space-y-3">
                <div className="flex items-center justify-between border-b border-[#c0c0c0] pb-1.5 flex-wrap gap-2">
                  <div>
                    <h2 className="font-bold text-[#000080] text-[13.5px]">
                      Web Apps Directory ({WEB_APP_CATALOG.length} Apps · {WEB_APP_CATEGORIES.length} Categories)
                    </h2>
                    <p className="text-[10.5px] text-[#555]">
                      Browse by category, filter apps that open inside a Desktop Window, or install any web app to your Start Menu &amp; Desktop.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-[11px] text-[#0000ee] underline"
                    onClick={() => navigate('app://installed')}
                  >
                    Manage Installed ({installedApps.length}) →
                  </button>
                </div>

                {/* Search + Mode Filter */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter web apps (e.g. Figma, Telegram, PDF, Python, Maps)..."
                    className="win98-sunken bg-white flex-1 min-w-[200px] px-2 py-1 text-[11.5px]"
                  />
                  <div className="flex items-center gap-1 text-[10.5px]">
                    <button
                      type="button"
                      className={`px-2 py-1 ${catalogModeFilter === 'all' ? 'win98-btn-pressed font-bold' : 'win98-btn'}`}
                      onClick={() => setCatalogModeFilter('all')}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className={`px-2 py-1 ${catalogModeFilter === 'window' ? 'win98-btn-pressed font-bold' : 'win98-btn'}`}
                      onClick={() => setCatalogModeFilter('window')}
                    >
                      In-Window
                    </button>
                    <button
                      type="button"
                      className={`px-2 py-1 ${catalogModeFilter === 'external' ? 'win98-btn-pressed font-bold' : 'win98-btn'}`}
                      onClick={() => setCatalogModeFilter('external')}
                    >
                      New Tab
                    </button>
                  </div>
                  {(catalogSearch || catalogCategory !== 'All' || catalogModeFilter !== 'all') && (
                    <button
                      type="button"
                      className="win98-btn px-2 py-1 text-[10.5px]"
                      onClick={() => {
                        setCatalogSearch('');
                        setCatalogCategory('All');
                        setCatalogModeFilter('all');
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Category Tabs */}
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setCatalogCategory('All')}
                    className={`px-2 py-0.5 text-[10.5px] ${catalogCategory === 'All' ? 'win98-btn-pressed font-bold text-[#000080]' : 'win98-btn'}`}
                  >
                    All ({WEB_APP_CATALOG.length})
                  </button>
                  {WEB_APP_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatalogCategory(cat)}
                      className={`px-2 py-0.5 text-[10.5px] ${catalogCategory === cat ? 'win98-btn-pressed font-bold text-[#000080]' : 'win98-btn'}`}
                    >
                      {cat} ({categoryCounts.get(cat) || 0})
                    </button>
                  ))}
                </div>

                {/* Grouped Category Cards */}
                {filtered.length === 0 ? (
                  <div className="border border-dashed border-[#808080] bg-white p-6 text-center text-[11.5px] text-[#555] space-y-2">
                    <div>No web apps matched your current filter.</div>
                    <button
                      type="button"
                      className="win98-btn px-3 py-1 text-[11px]"
                      onClick={() => openInstallModal({ editableUrl: true })}
                    >
                      + Install Custom URL
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedCategories.map((cat) => {
                      const items = filtered.filter((it) => it.category === cat);
                      if (items.length === 0) return null;
                      return (
                        <div key={cat} className="space-y-2">
                          <div className="flex items-center justify-between border-b border-[#d0d7de] pb-1">
                            <h3 className="font-bold text-[12px] text-[#000080]">
                              {cat} <span className="font-normal text-[#666]">({items.length})</span>
                            </h3>
                            {catalogCategory === 'All' && (
                              <button
                                type="button"
                                className="text-[10.5px] text-[#0000ee] underline"
                                onClick={() => setCatalogCategory(cat)}
                              >
                                Filter only {cat}
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {items.map((item) => {
                              const alreadyInstalled = installedApps.find(
                                (a) => a.url.toLowerCase() === item.url.toLowerCase()
                              );
                              return (
                                <div
                                  key={item.url}
                                  className="win98-raised bg-white p-2.5 flex flex-col gap-2"
                                >
                                  <div className="flex items-start gap-2.5">
                                    <SafeSiteIcon src={item.iconUrl} size={28} />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="font-bold text-[12px] truncate">{item.name}</div>
                                        <span className="text-[9px] px-1 py-0 border border-[#cbd5e1] bg-[#f1f5f9] text-[#334155] shrink-0">
                                          {item.defaultOpenMode === 'window' ? 'Window' : 'Tab'}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-[#666] truncate">{getHostLabel(item.url)}</div>
                                    </div>
                                  </div>
                                  <p className="text-[10.5px] text-[#333] leading-snug flex-1">
                                    {item.description}
                                  </p>
                                  <div className="flex items-center gap-1.5 pt-1">
                                    {item.defaultOpenMode === 'external' ? (
                                      <a
                                        href={item.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="win98-btn px-2 py-0.5 text-[10.5px] flex-1 text-center no-underline text-black"
                                      >
                                        Open ↗
                                      </a>
                                    ) : (
                                      <button
                                        type="button"
                                        className="win98-btn px-2 py-0.5 text-[10.5px] flex-1"
                                        onClick={() => navigate(item.url)}
                                      >
                                        Open
                                      </button>
                                    )}
                                    {alreadyInstalled ? (
                                      <button
                                        type="button"
                                        className="win98-btn px-2 py-0.5 text-[10.5px] flex-1 font-bold text-[#006400]"
                                        onClick={() => launchInstalledApp(alreadyInstalled)}
                                      >
                                        ✓ Launch
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="win98-btn px-2 py-0.5 text-[10.5px] flex-1 font-bold text-[#000080]"
                                        onClick={() =>
                                          openInstallModal({
                                            url: item.url,
                                            name: item.name,
                                            description: item.description,
                                            iconUrl: item.iconUrl,
                                            defaultOpenMode: item.defaultOpenMode,
                                            editableUrl: false,
                                          })
                                        }
                                      >
                                        + Install
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Retro Directory */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="border border-[#808080] bg-[#fffff0] p-3">
              <h2 className="font-bold text-[#800000] text-[13px] mb-2 border-b border-[#c0c0c0] pb-1">
                Classic 1998 Retro Sites
              </h2>
              <ul className="grid grid-cols-1 gap-1 text-[11.5px]">
                {RETRO_DIRECTORY.map((f) => (
                  <li key={f.url}>
                    <button
                      type="button"
                      className="text-[#0000ee] underline hover:text-[#ff0000]"
                      onClick={() => navigate(f.url)}
                    >
                      {f.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border border-[#808080] bg-[#f4f7fb] p-3 flex flex-col justify-between gap-3">
              <div>
                <h2 className="font-bold text-[#000080] text-[13px] mb-2 border-b border-[#c0c0c0] pb-1">
                  How Web App Installation Works
                </h2>
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-[#333] leading-relaxed">
                  <li>Open any real website (e.g. Photopea, Excalidraw, Wikipedia, or your own site).</li>
                  <li>Click <strong>Install App</strong> in the toolbar above (or <strong>+ Install Custom URL</strong>).</li>
                  <li>The browser reads the site title, icon, and web manifest automatically.</li>
                  <li>Choose <strong>Standalone Window</strong> or <strong>New Browser Tab</strong> (for sites that block embedded frames).</li>
                  <li>Launch anytime from the Desktop shortcut or Start Menu!</li>
                </ol>
              </div>
              <div className="flex gap-2">
                <a
                  href="https://www.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="win98-btn px-3 py-1 text-[11px] no-underline text-black"
                >
                  Open Google ↗
                </a>
                <a
                  href="https://duckduckgo.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="win98-btn px-3 py-1 text-[11px] no-underline text-black"
                >
                  Open DuckDuckGo ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (currentUrl === 'app://installed') {
      return (
        <div className="p-4 sm:p-5 bg-white text-black font-sans min-h-full space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#000080] pb-2">
            <div>
              <h1 className="text-[19px] font-bold text-[#000080]">Installed Web Applications</h1>
              <p className="text-[11px] text-[#555]">
                Manage apps installed from Internet Explorer to your Desktop and Start Menu.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="win98-btn px-3 py-1 font-bold text-[11px]"
                onClick={() => openInstallModal({ editableUrl: true })}
              >
                + Install Custom URL
              </button>
              <button
                type="button"
                className="win98-btn px-3 py-1 text-[11px]"
                onClick={() => navigate('home://welcome')}
              >
                Browse Catalog
              </button>
            </div>
          </div>

          {installedApps.length === 0 ? (
            <div className="border border-dashed border-[#808080] bg-[#f8fafc] p-8 text-center space-y-3">
              <Win98Icon name="ie" size={36} />
              <div className="font-bold text-[13px]">No web applications installed yet</div>
              <p className="text-[11.5px] text-[#555] max-w-[380px] mx-auto">
                Install any website from the catalog or enter a custom URL to create a standalone app window and Desktop shortcut.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  className="win98-btn px-4 py-1 font-bold text-[11px]"
                  onClick={() => openInstallModal({ editableUrl: true })}
                >
                  + Install Web App
                </button>
                <button
                  type="button"
                  className="win98-btn px-4 py-1 text-[11px]"
                  onClick={() => navigate('home://welcome')}
                >
                  Explore Web Apps
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {installedApps.map((app) => {
                const isPinned = desktopIcons.some(
                  (ic) => ic.appId === 'web-app' && ic.params?.webAppId === app.id
                );
                return (
                  <div key={app.id} className="win98-raised bg-[#f9fafb] p-3 flex flex-col gap-2.5">
                    <div className="flex items-start gap-3">
                      <SafeSiteIcon src={app.iconUrl} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[13px] truncate">{app.name}</span>
                          <span className="text-[9.5px] px-1.5 py-0.5 border border-[#808080] bg-white text-[#333]">
                            {app.openMode === 'window' ? 'Standalone Window' : 'New Browser Tab'}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[#006400] truncate">{app.url}</div>
                        {app.description && (
                          <p className="text-[10.5px] text-[#444] mt-1 line-clamp-2">{app.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#d0d0d0]">
                      {app.openMode === 'external' ? (
                        <a
                          href={app.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="win98-btn px-2.5 py-1 text-[11px] font-bold no-underline text-[#000080]"
                        >
                          Open ↗
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="win98-btn px-2.5 py-1 text-[11px] font-bold text-[#000080]"
                          onClick={() => launchInstalledApp(app)}
                        >
                          Open App
                        </button>
                      )}
                      <a
                        href={app.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="win98-btn px-2 py-1 text-[10.5px] no-underline text-black"
                      >
                        New Tab ↗
                      </a>
                      <button
                        type="button"
                        className="win98-btn px-2 py-1 text-[10.5px]"
                        onClick={() => toggleDesktopPinForApp(app)}
                      >
                        {isPinned ? 'Unpin Desktop' : 'Pin Desktop'}
                      </button>
                      <button
                        type="button"
                        className="win98-btn px-2 py-1 text-[10.5px]"
                        onClick={() =>
                          updateInstalledWebApp(app.id, {
                            openMode: app.openMode === 'window' ? 'external' : 'window',
                          })
                        }
                      >
                        {app.openMode === 'window' ? 'Use Tab Mode' : 'Use Window Mode'}
                      </button>
                      <button
                        type="button"
                        className="win98-btn px-2 py-1 text-[10.5px] text-[#991b1b] ml-auto"
                        onClick={() => setConfirmUninstallId(app.id)}
                      >
                        Uninstall
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (currentUrl === 'web://geocities.98') {
      return (
        <div
          className="p-5 min-h-full text-[#ffff00] font-sans"
          style={{
            backgroundColor: '#000044',
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        >
          <div className="max-w-[560px] mx-auto border-4 border-[#00ffff] bg-[#000080]/90 p-5 text-center">
            <h1 className="text-[26px] font-bold text-[#ff66cc] mb-1" style={{ fontFamily: 'Comic Sans MS, Tahoma, sans-serif' }}>
              ★ Welcome to My Home Page! ★
            </h1>
            <p className="text-[12px] text-[#00ffff] mb-3">Best viewed in Internet Explorer at 800×600 resolution!</p>
            <div className="border-t-2 border-b-2 border-[#ffd700] py-2 my-3 text-[#ffffff] text-[12px]">
              Hi! I love classic PC games, MIDI music, pixel art, and building cool pages on the Information Superhighway!
            </div>
            <div className="flex justify-center gap-3 flex-wrap my-4">
              <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('web://arcade.98')}>Play Games</button>
              <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('web://guestbook.98')}>Sign Guestbook</button>
              <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('web://gallery.98')}>Cool Wallpapers</button>
            </div>
            <div className="mt-4 inline-block bg-black border-2 border-[#c0c0c0] px-3 py-1 font-mono text-[#00ff00] text-[12px]">
              Visitor Count: 001998
            </div>
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://arcade.98') {
      const games: Array<{ id: AppId; name: string; desc: string }> = [
        { id: 'minesweeper', name: 'Minesweeper', desc: 'Classic logic grid with chord-click & best times.' },
        { id: 'solitaire', name: 'Solitaire', desc: 'Klondike with drag-and-drop & win cascade.' },
        { id: 'freecell', name: 'FreeCell', desc: 'Strategic card puzzle with game number picker.' },
        { id: 'hearts', name: 'Hearts', desc: '4-player trick-taking with rotating passes.' },
        { id: 'pinball', name: '3D Pinball', desc: 'Space Cadet flippers, slingshots & targets.' },
      ];
      return (
        <div className="p-5 bg-[#101830] text-white min-h-full font-sans">
          <h1 className="text-[22px] font-bold text-[#ffd700] mb-1">Classic Arcade Hub 98</h1>
          <p className="text-[11px] text-[#b0c8ff] mb-4">Launch any installed Windows 98 game straight from the web!</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {games.map((g) => (
              <div key={g.id} className="bg-[#1b2952] border-2 border-[#5c7fd6] p-3 flex items-center gap-3">
                <Win98Icon name={g.id as 'minesweeper'} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[13px]">{g.name}</div>
                  <div className="text-[11px] text-[#c8d8ff]">{g.desc}</div>
                </div>
                <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => openApp(g.id)}>
                  Play
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://guestbook.98') {
      return (
        <div className="p-5 bg-[#fffff0] text-black min-h-full font-serif">
          <h1 className="text-[22px] font-bold text-[#800000] border-b-2 border-[#800000] pb-1 mb-3">Visitor Guestbook</h1>
          <form onSubmit={signGuestbook} className="font-sans bg-[#f4f0e0] border border-[#808080] p-3 mb-4 space-y-2 max-w-[460px]">
            <div className="font-bold text-[12px]">Sign the Guestbook (saved locally)</div>
            <input value={gbName} onChange={(e) => setGbName(e.target.value)} placeholder="Your handle" className="win98-sunken bg-white w-full px-2 py-1" />
            <textarea value={gbMsg} onChange={(e) => setGbMsg(e.target.value)} placeholder="Leave a retro note..." className="win98-sunken bg-white w-full px-2 py-1 h-16 resize-none" />
            <button type="submit" className="win98-btn px-4 py-1 font-bold">Sign Guestbook</button>
          </form>
          <div className="space-y-3 font-sans max-w-[520px]">
            {guestEntries.map((entry, idx) => (
              <div key={idx} className="border-b border-[#ccc] pb-2">
                <div className="font-bold text-[#000080] text-[12px]">
                  {entry.name} <span className="font-normal text-[#666]">· {entry.date}</span>
                </div>
                <div className="text-[12px] mt-0.5">{entry.msg}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://weather.98') {
      return (
        <div className="p-5 bg-[#e6f2ff] text-black min-h-full font-sans">
          <h1 className="text-[20px] font-bold text-[#004080] mb-3">Weather Channel 98 (Forecast)</h1>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-[560px]">
            {[
              { city: 'Redmond, WA', temp: '68°F', cond: 'Partly Cloudy' },
              { city: 'San Francisco, CA', temp: '64°F', cond: 'Sunny & Crisp' },
              { city: 'New York, NY', temp: '78°F', cond: 'Clear Skies' },
              { city: 'Tokyo, JP', temp: '74°F', cond: 'Light Breeze' },
            ].map((w) => (
              <div key={w.city} className="win98-raised bg-white p-3 text-center">
                <div className="font-bold text-[12px] text-[#000080]">{w.city}</div>
                <div className="text-[22px] font-bold my-1">{w.temp}</div>
                <div className="text-[11px] text-[#404040]">{w.cond}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl.startsWith('search://web')) {
      const q = activeSearchQuery;
      const qLower = q.toLowerCase();
      const liveResults = q ? searchResultsCache[q] || [] : [];
      const internalMatches = RETRO_DIRECTORY.filter(
        (f) => !q || f.title.toLowerCase().includes(qLower) || f.url.toLowerCase().includes(qLower)
      );
      const catalogMatches = WEB_APP_CATALOG.filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(qLower) ||
          c.description.toLowerCase().includes(qLower) ||
          c.category.toLowerCase().includes(qLower)
      );
      const installedMatches = installedApps.filter(
        (a) => !q || a.name.toLowerCase().includes(qLower) || a.url.toLowerCase().includes(qLower)
      );
      const qIsRtl = /[\u0600-\u06FF]/.test(q);
      const wikiSearchUrl = qIsRtl
        ? `https://fa.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`
        : `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`;
      const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;

      return (
        <div className="p-5 bg-white text-black min-h-full font-sans space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-[20px] font-bold text-[#000080]">WebSearch</h1>
              <p className="text-[11px] text-[#555]">
                Search the live web (Persian &amp; English) and browse results directly inside this window.
              </p>
            </div>
            <button
              type="button"
              className="win98-btn px-2.5 py-1 text-[11px]"
              onClick={() => navigate('home://welcome')}
            >
              Browse App Catalog
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`search://web?q=${encodeURIComponent(searchQuery)}`);
            }}
            className="flex gap-2 max-w-[580px]"
          >
            <input
              type="text"
              dir="auto"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="win98-sunken flex-1 px-2 py-1 bg-white text-[12px]"
              placeholder="Search Persian or English websites, or enter a URL..."
            />
            <button type="submit" className="win98-btn px-4 py-1 text-[11px] font-bold">
              Search
            </button>
          </form>

          {q && (
            <div className="space-y-3 border-b border-[#c0c0c0] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-[12.5px] text-[#000080]">
                  Live Web Results for &ldquo;{q}&rdquo;
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="win98-btn px-2 py-0.5 text-[10.5px]"
                    onClick={() => navigate(wikiSearchUrl, undefined, 'reader')}
                  >
                    Open Wikipedia Here
                  </button>
                  <a
                    href={googleSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="win98-btn px-2 py-0.5 text-[10.5px] no-underline text-black"
                  >
                    Google ↗
                  </a>
                </div>
              </div>

              {searchLoading && (
                <div className="bg-[#f4f7fb] border border-[#b8c4d8] p-3 text-[12px] text-[#000080]">
                  Searching the live web for &ldquo;{q}&rdquo;...
                </div>
              )}

              {!searchLoading && searchError && (
                <div className="bg-[#fff5f5] border border-[#c98a8a] p-3 text-[11.5px] text-[#7f1d1d] flex items-center justify-between gap-2 flex-wrap">
                  <span>{searchError}</span>
                  <button
                    type="button"
                    className="win98-btn px-2 py-0.5 text-[10.5px]"
                    onClick={reloadCurrentTab}
                  >
                    Retry
                  </button>
                </div>
              )}

              {!searchLoading && !searchError && liveResults.length > 0 && (
                <div className="space-y-2.5 max-w-[760px]">
                  {liveResults.map((result) => {
                    const isRtlItem = /[\u0600-\u06FF]/.test(`${result.title} ${result.snippet}`);
                    const sourceLabel =
                      result.source === 'wiki-fa'
                        ? 'FA WIKI'
                        : result.source === 'wiki-en'
                          ? 'EN WIKI'
                          : 'WEB';
                    return (
                      <div
                        key={result.url}
                        className="border border-[#d0d7e2] bg-[#fafcff] p-2.5 hover:border-[#000080] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <SafeSiteIcon src={result.iconUrl} size={18} className="mt-0.5" />
                            <div className="min-w-0 flex-1" dir={isRtlItem ? 'rtl' : 'ltr'}>
                              <button
                                type="button"
                                className="text-[13px] font-bold text-[#0000ee] hover:underline text-left w-full"
                                style={{ textAlign: isRtlItem ? 'right' : 'left' }}
                                onMouseEnter={() => scheduleHoverPrefetch(result.url, result.source !== 'web')}
                                onMouseLeave={cancelHoverPrefetch}
                                onClick={() => navigate(result.url)}
                              >
                                {result.title}
                              </button>
                              <div className="flex items-center gap-1.5 text-[10.5px] text-[#006400] mt-0.5 flex-wrap">
                                <span className="truncate">{result.domain}</span>
                                <span className="px-1 py-0 bg-[#e6edf8] text-[#000080] border border-[#b0c0da] text-[9px] font-bold">
                                  {sourceLabel}
                                </span>
                              </div>
                              {result.snippet && (
                                <p className="text-[11.5px] text-[#333] mt-1 leading-relaxed">
                                  {result.snippet}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              className="win98-btn px-2 py-0.5 text-[10px] font-bold text-[#000080]"
                              title="Open directly in Safe Reader Mode inside this window"
                              onMouseEnter={() => scheduleHoverPrefetch(result.url, true)}
                              onMouseLeave={cancelHoverPrefetch}
                              onClick={() => navigate(result.url, undefined, 'reader')}
                            >
                              Reader
                            </button>
                            <a
                              href={result.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open in external browser tab"
                              className="win98-btn px-1.5 py-0.5 text-[10px] no-underline text-[#333]"
                            >
                              ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!searchLoading && !searchError && liveResults.length === 0 && (
                <div className="bg-[#ffffe1] border border-[#808080] p-2.5 text-[11.5px] text-[#333]">
                  No live web results returned for &ldquo;{q}&rdquo;. Try different keywords or open Wikipedia above.
                </div>
              )}
            </div>
          )}

          {installedMatches.length > 0 && (
            <div>
              <div className="font-bold text-[12px] text-[#006400] mb-1.5">Installed Web Apps</div>
              <div className="space-y-2">
                {installedMatches.map((app) => (
                  <div key={app.id} className="flex items-center gap-2.5">
                    <SafeSiteIcon src={app.iconUrl} size={20} />
                    <button
                      type="button"
                      className="text-[12.5px] font-bold text-[#0000ee] underline"
                      onClick={() => launchInstalledApp(app)}
                    >
                      {app.name}
                    </button>
                    <span className="text-[10.5px] text-[#008000] truncate">{app.url}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="font-bold text-[12px] text-[#000080] mb-1.5">Installable Web Apps Directory</div>
            <div className="space-y-2">
              {catalogMatches.map((item) => (
                <div key={item.url} className="flex items-center gap-2.5 flex-wrap">
                  <SafeSiteIcon src={item.iconUrl} size={20} />
                  <button
                    type="button"
                    className="text-[12.5px] font-bold text-[#0000ee] underline"
                    onClick={() => navigate(item.url)}
                  >
                    {item.name}
                  </button>
                  <span className="text-[10.5px] text-[#555]">— {item.description}</span>
                  <button
                    type="button"
                    className="win98-btn px-2 py-0 text-[10px]"
                    onClick={() =>
                      openInstallModal({
                        url: item.url,
                        name: item.name,
                        description: item.description,
                        iconUrl: item.iconUrl,
                        defaultOpenMode: item.defaultOpenMode,
                        editableUrl: false,
                      })
                    }
                  >
                    + Install
                  </button>
                </div>
              ))}
              {catalogMatches.length === 0 && (
                <p className="text-[11.5px] text-[#666]">No catalog web apps matched &ldquo;{q}&rdquo;.</p>
              )}
            </div>
          </div>

          <div>
            <div className="font-bold text-[12px] text-[#800000] mb-1.5">Classic Portal Pages</div>
            <div className="space-y-2">
              {internalMatches.map((m) => (
                <div key={m.url}>
                  <button
                    type="button"
                    className="text-[12.5px] font-bold text-[#0000ee] underline"
                    onClick={() => navigate(m.url)}
                  >
                    {m.title}
                  </button>
                  <div className="text-[10.5px] text-[#008000]">{m.url}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://technews.98') {
      return (
        <div className="p-5 bg-white text-black min-h-full font-serif">
          <h1 className="text-[22px] font-bold border-b-2 border-black pb-1 mb-3">RetroByte Daily · June 1998</h1>
          <div className="space-y-4 text-[13px] leading-relaxed">
            <article>
              <h2 className="font-bold text-[#000080] text-[15px]">USB Support Arrives on Home Desktops</h2>
              <p>Plugging in mice, scanners, and digital cameras without rebooting is changing how people use home computers everywhere.</p>
            </article>
            <article>
              <h2 className="font-bold text-[#000080] text-[15px]">3D Graphics Accelerators Make Pinball Shine</h2>
              <p>Desktop games now boast crisp physics, vibrant colors, and instant keyboard responsiveness right inside everyday PCs.</p>
            </article>
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://space.98') {
      return (
        <div className="p-5 bg-[#081124] text-[#dce8ff] min-h-full font-sans">
          <h1 className="text-[20px] font-bold text-[#70c4ff] mb-2">Cosmic Space Archive</h1>
          <p className="text-[12px] mb-3 max-w-[520px]">A nostalgic gallery of planetary rings, distant nebulae, and classic late-90s starfield wallpapers.</p>
          <img src="/src/assets/images/wallpaper_space_1797614395423.jpg" alt="Deep Space Planet Horizon" referrerPolicy="no-referrer" className="w-full max-w-[460px] border-2 border-[#70c4ff]" />
          <button type="button" className="win98-btn mt-3 px-3 py-1" onClick={() => updatePreferences({ wallpaperId: 'space', wallpaperMode: 'fill' })}>Set as Desktop Wallpaper</button>
        </div>
      );
    }

    if (currentUrl === 'web://gallery.98') {
      return (
        <div className="p-5 bg-[#f0f0f0] text-black min-h-full font-sans">
          <h1 className="text-[18px] font-bold text-[#000080] mb-3">Desktop Wallpaper Gallery</h1>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { id: 'bliss', name: 'Meadow Bliss', src: '/src/assets/images/wallpaper_bliss_1797614394892.jpg' },
              { id: 'clouds', name: 'Clouds', src: '/src/assets/images/wallpaper_clouds_1797614394549.jpg' },
              { id: 'space', name: 'Deep Space', src: '/src/assets/images/wallpaper_space_1797614395423.jpg' },
            ].map((w) => (
              <div key={w.id} className="win98-raised p-2 flex flex-col gap-2">
                <img src={w.src} alt={w.name} referrerPolicy="no-referrer" className="w-full h-[90px] object-cover border border-[#808080]" />
                <div className="font-bold text-[11px]">{w.name}</div>
                <button type="button" className="win98-btn py-0.5" onClick={() => updatePreferences({ wallpaperId: w.id, wallpaperMode: 'fill' })}>Apply Wallpaper</button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (isSafeHttpUrl(currentUrl)) {
      const blockedByHeaders = currentSiteMeta?.embeddable === false;
      const modeSwitchControls = (
        <div className="flex items-center gap-1 shrink-0 flex-wrap">
          <button
            type="button"
            className={`px-2 py-0 text-[10px] font-bold ${
              activeViewMode === 'frame' ? 'win98-btn-pressed text-[#000080]' : 'win98-btn'
            }`}
            onClick={() => setTabViewMode('frame')}
          >
            Live Frame
          </button>
          <button
            type="button"
            className={`px-2 py-0 text-[10px] font-bold ${
              activeViewMode === 'reader' ? 'win98-btn-pressed text-[#006400]' : 'win98-btn'
            }`}
            onClick={() => setTabViewMode('reader')}
          >
            Reader View
          </button>
          <button
            type="button"
            className="win98-btn px-2 py-0 text-[10px] font-bold text-[#000080]"
            onClick={() =>
              installedByCurrentUrl
                ? launchInstalledApp(installedByCurrentUrl)
                : openInstallModal({
                    url: currentUrl,
                    defaultOpenMode: blockedByHeaders ? 'external' : 'window',
                  })
            }
          >
            {installedByCurrentUrl ? 'Open App' : '+ Install'}
          </button>
          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline text-[10px] font-bold ml-1"
          >
            External ↗
          </a>
        </div>
      );

      if (activeViewMode === 'reader') {
        return (
          <div className="flex flex-col h-full bg-white text-black">
            <div className="bg-[#eef6ee] border-b border-[#808080] px-2 py-1 text-[10.5px] flex items-center justify-between gap-2 shrink-0 flex-wrap">
              <span className="truncate text-[#1b4d1b]">
                {blockedByHeaders
                  ? `Safe In-Site Reader · ${getHostLabel(currentUrl)} restricts direct frames, so it opened cleanly here.`
                  : `Safe In-Site Reader · Browsing ${getHostLabel(currentUrl)} inside this window.`}
              </span>
              {modeSwitchControls}
            </div>

            <div className="flex-1 overflow-auto bg-[#f4f7fb] p-4">
              {isCurrentReaderLoading && !currentReader && (
                <div className="max-w-[780px] mx-auto win98-raised bg-white p-6 text-center space-y-2">
                  <div className="text-[13px] font-bold text-[#000080]">
                    Loading {getHostLabel(currentUrl)} inside this window...
                  </div>
                  <div className="text-[11px] text-[#555] break-all">{currentUrl}</div>
                </div>
              )}

              {!isCurrentReaderLoading && currentReaderError && !currentReader && (
                <div className="max-w-[540px] mx-auto win98-raised bg-[var(--win-face)] p-5 text-center space-y-3 mt-4">
                  <div className="flex justify-center">
                    <SafeSiteIcon src={currentSiteMeta?.iconUrl || getFaviconForUrl(currentUrl)} size={40} />
                  </div>
                  <h2 className="text-[15px] font-bold text-[#000080]">
                    {currentSiteMeta?.title || getHostLabel(currentUrl)}
                  </h2>
                  <p className="text-[11px] text-[#006400] break-all">{currentUrl}</p>
                  <div className="bg-[#ffffe1] border border-[#808080] p-2.5 text-[11px] text-[#333] leading-relaxed">
                    {currentReaderError}
                    {blockedByHeaders && ` (${currentSiteMeta?.frameBlockReason || 'frame restricted'})`}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      className="win98-btn px-3 py-1 text-[11px] font-bold"
                      onClick={reloadCurrentTab}
                    >
                      Retry Reader
                    </button>
                    <button
                      type="button"
                      className="win98-btn px-3 py-1 text-[11px]"
                      onClick={() => setTabViewMode('frame')}
                    >
                      Try Live Frame
                    </button>
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="win98-btn px-3 py-1 text-[11px] font-bold no-underline text-[#000080]"
                    >
                      Open External ↗
                    </a>
                  </div>
                </div>
              )}

              {currentReader && (
                <article
                  dir={currentReader.dir}
                  className="max-w-[820px] mx-auto bg-white border border-[#b8c4d8] shadow-sm p-5 space-y-4"
                >
                  <header className="border-b border-[#d0d7e2] pb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <SafeSiteIcon src={currentReader.iconUrl} size={22} />
                        <span className="text-[12px] font-bold text-[#000080] truncate">
                          {currentReader.siteName}
                        </span>
                        <span className="text-[10.5px] text-[#006400] truncate" dir="ltr">
                          {currentReader.domain}
                        </span>
                      </div>
                      {!currentReader.reachable && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#fff1f2] text-[#991b1b] border border-[#fca5a5]">
                          HTTP {currentReader.statusCode}
                        </span>
                      )}
                    </div>
                    <h1 className="text-[20px] font-bold text-[#111] leading-snug">
                      {currentReader.title}
                    </h1>
                    {currentReader.description && (
                      <p className="text-[12.5px] text-[#444] leading-relaxed">
                        {currentReader.description}
                      </p>
                    )}
                    {currentReader.heroImage && isSafeHttpUrl(currentReader.heroImage) && (
                      <div className="pt-1">
                        <img
                          src={currentReader.heroImage}
                          alt={currentReader.title}
                          decoding="async"
                          fetchPriority="high"
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[300px] object-cover border border-[#d0d7e2] bg-[#f4f7fb]"
                        />
                      </div>
                    )}
                  </header>

                  <div className="space-y-2.5 text-[13px] text-[#1f2937] leading-7">
                    {currentReader.blocks.map((block, idx) => {
                      if (block.type === 'h1') {
                        return (
                          <h2 key={idx} className="text-[17px] font-bold text-[#000080] pt-2">
                            {block.text}
                          </h2>
                        );
                      }
                      if (block.type === 'h2') {
                        return (
                          <h3 key={idx} className="text-[15px] font-bold text-[#000080] pt-1.5">
                            {block.text}
                          </h3>
                        );
                      }
                      if (block.type === 'h3') {
                        return (
                          <h4 key={idx} className="text-[13.5px] font-bold text-[#1f2937] pt-1">
                            {block.text}
                          </h4>
                        );
                      }
                      if (block.type === 'li') {
                        return (
                          <div key={idx} className="flex gap-2 items-start">
                            <span className="text-[#000080] font-bold mt-0.5">•</span>
                            <span className="flex-1">{block.text}</span>
                          </div>
                        );
                      }
                      if (block.type === 'quote') {
                        return (
                          <blockquote
                            key={idx}
                            className="border-s-4 border-[#000080] bg-[#f4f7fb] px-3 py-2 text-[#333] italic"
                          >
                            {block.text}
                          </blockquote>
                        );
                      }
                      return <p key={idx}>{block.text}</p>;
                    })}
                  </div>

                  {currentReader.images.length > 0 && (
                    <section className="pt-2 border-t border-[#e5e7eb] space-y-2">
                      <h3 className="text-[12.5px] font-bold text-[#000080]">Images</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {currentReader.images
                          .filter((img) => isSafeHttpUrl(img.src))
                          .map((img, idx) => (
                            <div key={`${img.src}-${idx}`} className="border border-[#d0d7e2] bg-[#f9fafb] p-1">
                              <img
                                src={img.src}
                                alt={img.alt}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-[110px] object-cover"
                              />
                              {img.alt && (
                                <div className="text-[10px] text-[#555] truncate mt-1">{img.alt}</div>
                              )}
                            </div>
                          ))}
                      </div>
                    </section>
                  )}

                  {currentReader.links.length > 0 && (
                    <section className="pt-3 border-t border-[#d0d7e2] space-y-2">
                      <h3 className="text-[13px] font-bold text-[#000080]">
                        Continue Browsing Inside This Window ({currentReader.links.length} links)
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-1.5">
                        {currentReader.links.map((link) => (
                          <button
                            key={link.url}
                            type="button"
                            onMouseEnter={() => scheduleHoverPrefetch(link.url, true)}
                            onMouseLeave={cancelHoverPrefetch}
                            onClick={() => navigate(link.url, undefined, 'reader')}
                            className="text-start px-2.5 py-1.5 border border-[#d0d7e2] bg-[#f8fafc] hover:bg-[#eef4ff] hover:border-[#000080] flex items-center justify-between gap-2 min-w-0"
                          >
                            <span className="text-[11.5px] text-[#0000ee] underline truncate">
                              {link.text}
                            </span>
                            <span className="text-[9.5px] text-[#666] shrink-0" dir="ltr">
                              {getHostLabel(link.url)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </article>
              )}
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-col h-full bg-white">
          <div className="bg-[#ffffe1] border-b border-[#808080] px-2 py-1 text-[10.5px] flex items-center justify-between gap-2 shrink-0 flex-wrap">
            <span className="truncate text-[#333]">
              {activeTab.loading
                ? `Fast-loading ${getHostLabel(currentUrl)}...`
                : `Viewing ${getHostLabel(currentUrl)} live. Blank frame? Click Reader View.`}
            </span>
            {modeSwitchControls}
          </div>
          {activeTab.loading && (
            <div className="h-[3px] w-full bg-[#dbeafe] overflow-hidden shrink-0">
              <div className="h-full w-1/3 bg-[#1d4ed8] animate-pulse" />
            </div>
          )}
          <iframe
            key={`${activeTab.id}-${currentUrl}-${activeTab.reloadKey}`}
            src={currentUrl}
            title={activeTab.title || getHostLabel(currentUrl)}
            loading="eager"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-pointer-lock"
            referrerPolicy="no-referrer"
            allow="fullscreen; autoplay; gamepad; pointer-lock; accelerometer; gyroscope; clipboard-read; clipboard-write"
            onLoad={() => {
              setTabs((prev) =>
                prev.map((t) => (t.id === activeTab.id ? { ...t, loading: false } : t))
              );
            }}
            className="flex-1 w-full border-0 bg-white"
          />
        </div>
      );
    }

    return (
      <div className="p-6 bg-white text-black font-sans min-h-full">
        <div className="flex items-center gap-2 mb-3">
          <Win98Icon name="msg-info" size={28} />
          <h1 className="text-[18px] font-bold">The page cannot be displayed</h1>
        </div>
        <p className="text-[12px] mb-3">
          The page you are looking for ({currentUrl}) is currently unavailable or uses an unsupported protocol.
        </p>
        <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('home://welcome')}>
          Return Home
        </button>
      </div>
    );
  };

  const confirmUninstallApp = confirmUninstallId
    ? installedApps.find((a) => a.id === confirmUninstallId)
    : undefined;

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0 relative">
      <AppMenuBar
        sections={[
          {
            label: 'File',
            items: [
              { label: 'New Tab', onClick: () => openNewTab('home://welcome') },
              { label: 'New Window', onClick: () => openApp('ie') },
              { label: 'Install Web App...', onClick: () => openInstallModal({ editableUrl: !isSafeHttpUrl(currentUrl) }) },
              { label: 'Installed Web Apps', onClick: () => navigate('app://installed') },
              { label: 'Close Window', onClick: () => closeWindow(win.id) },
            ],
          },
          {
            label: 'View',
            items: [
              {
                label: 'Favorites Bar',
                checked: sidePanel === 'favorites',
                onClick: () => setSidePanel(sidePanel === 'favorites' ? 'none' : 'favorites'),
              },
              {
                label: 'History Bar',
                checked: sidePanel === 'history',
                onClick: () => setSidePanel(sidePanel === 'history' ? 'none' : 'history'),
              },
              { label: 'Refresh', onClick: reloadCurrentTab },
            ],
          },
          {
            label: 'Favorites',
            items: [
              { label: isBookmarked ? 'Remove Current Page' : 'Add Current Page', onClick: toggleBookmark },
              ...bookmarks.map((f) => ({ label: f.title, onClick: () => navigate(f.url) })),
            ],
          },
          {
            label: 'Apps',
            items: [
              { label: 'Install Custom URL...', onClick: () => openInstallModal({ editableUrl: true }) },
              { label: `Manage Installed (${installedApps.length})`, onClick: () => navigate('app://installed') },
              ...installedApps.slice(0, 8).map((app) => ({
                label: app.name,
                onClick: () => launchInstalledApp(app),
              })),
            ],
          },
        ]}
      />

      {/* Toolbar */}
      <div className="flex items-center gap-1 px-1 py-1 border-b border-[var(--win-shadow)] shrink-0 flex-wrap">
        <button
          type="button"
          className="win98-btn px-2 py-0.5 text-[11px]"
          disabled={activeTab.histIdx <= 0}
          onClick={goBack}
        >
          ← Back
        </button>
        <button
          type="button"
          className="win98-btn px-2 py-0.5 text-[11px]"
          disabled={activeTab.histIdx >= activeTab.history.length - 1}
          onClick={goForward}
        >
          → Fwd
        </button>
        <button type="button" className="win98-btn px-2 py-0.5 text-[11px]" onClick={reloadCurrentTab}>
          ↻ Refresh
        </button>
        <button
          type="button"
          className="win98-btn px-2 py-0.5 text-[11px]"
          onClick={() => navigate('home://welcome')}
        >
          Home
        </button>
        <div className="win98-vr h-5 mx-0.5" />
        <button
          type="button"
          className={`px-2 py-0.5 text-[11px] ${sidePanel === 'favorites' ? 'win98-btn-pressed' : 'win98-btn'}`}
          onClick={() => setSidePanel(sidePanel === 'favorites' ? 'none' : 'favorites')}
        >
          Favorites
        </button>
        <button
          type="button"
          className={`px-2 py-0.5 text-[11px] ${sidePanel === 'history' ? 'win98-btn-pressed' : 'win98-btn'}`}
          onClick={() => setSidePanel(sidePanel === 'history' ? 'none' : 'history')}
        >
          History
        </button>
        <button
          type="button"
          className="win98-btn px-2 py-0.5 text-[11px]"
          onClick={() => navigate('app://installed')}
        >
          Apps ({installedApps.length})
        </button>
        <div className="flex-1" />
        {isSafeHttpUrl(currentUrl) && (
          <button
            type="button"
            className={`px-2 py-0.5 text-[11px] font-bold ${
              activeViewMode === 'reader' ? 'win98-btn-pressed text-[#006400]' : 'win98-btn'
            }`}
            title="Switch between Live Frame and Safe In-Site Reader View"
            onClick={() => setTabViewMode(activeViewMode === 'reader' ? 'frame' : 'reader')}
          >
            {activeViewMode === 'reader' ? 'Live Frame' : 'Reader View'}
          </button>
        )}
        <button
          type="button"
          className="win98-btn px-2.5 py-0.5 text-[11px] font-bold text-[#000080]"
          onClick={() => {
            if (isSafeHttpUrl(currentUrl)) {
              if (installedByCurrentUrl) {
                launchInstalledApp(installedByCurrentUrl);
              } else {
                openInstallModal({ url: currentUrl });
              }
            } else {
              openInstallModal({ editableUrl: true });
            }
          }}
        >
          {installedByCurrentUrl ? '✓ Open App' : '+ Install App'}
        </button>
      </div>

      {/* Address Bar */}
      <form
        className="flex items-center gap-1.5 px-1.5 py-1 border-b border-[var(--win-shadow)] shrink-0"
        onSubmit={(e) => {
          e.preventDefault();
          navigate(address);
        }}
      >
        <span className="text-[#404040] text-[11px]">Address</span>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="win98-sunken flex-1 px-1.5 py-[2px] bg-white text-[11.5px]"
          placeholder="https://example.com or search..."
        />
        <button
          type="button"
          onClick={toggleBookmark}
          title={isBookmarked ? 'Remove from Favorites' : 'Add to Favorites'}
          className="win98-btn px-2 py-[2px] text-[11px]"
        >
          {isBookmarked ? '★' : '☆'}
        </button>
        <button type="submit" className="win98-btn px-2.5 py-[2px] text-[11px] font-bold">
          Go
        </button>
      </form>

      {/* Multi-Tab Strip */}
      <div className="flex items-center gap-0.5 px-1 pt-1 border-b border-[var(--win-shadow)] bg-[var(--win-face)] shrink-0 overflow-x-auto">
        {tabs.map((tab) => {
          const url = tab.history[tab.histIdx];
          const isActive = tab.id === activeTab.id;
          const label = getTabLabel(url, installedApps, tab.title);
          const tabIcon = isSafeHttpUrl(url) ? siteMetaCache[url]?.iconUrl || getFaviconForUrl(url) : undefined;
          return (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={`flex items-center gap-1.5 px-2 py-0.5 text-[11px] max-w-[170px] cursor-default select-none border-t border-l border-r shrink-0 ${
                isActive
                  ? 'bg-white border-[#808080] font-bold -mb-[1px] pb-[3px] z-10'
                  : 'bg-[#d8d8d8] border-[#999] text-[#333] hover:bg-[#e8e8e8]'
              }`}
            >
              {tabIcon ? <SafeSiteIcon src={tabIcon} size={13} /> : <Win98Icon name="ie" size={13} />}
              <span className="truncate">{label}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                title="Close tab"
                className="ml-0.5 text-[11px] leading-none px-0.5 hover:bg-[#c00] hover:text-white rounded-[2px]"
              >
                ×
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => openNewTab('home://welcome')}
          title="New Tab"
          className="win98-btn px-2 py-0 text-[11px] ml-0.5 mb-0.5 shrink-0"
        >
          +
        </button>
      </div>

      {/* Main Browser Area */}
      <div className="flex-1 flex min-h-0 gap-[2px] p-[2px]">
        {sidePanel !== 'none' && (
          <div className="win98-sunken bg-white w-[196px] shrink-0 overflow-auto p-2 flex flex-col gap-1">
            <div className="flex items-center justify-between border-b border-[#c0c0c0] pb-1 mb-1">
              <span className="font-bold text-[11px]">
                {sidePanel === 'favorites' ? 'Favorites' : 'History'}
              </span>
              {sidePanel === 'history' && globalHistory.length > 0 && (
                <button
                  type="button"
                  onClick={clearHistory}
                  className="text-[10px] text-[#991b1b] underline"
                >
                  Clear
                </button>
              )}
            </div>

            {sidePanel === 'favorites' ? (
              bookmarks.map((item) => (
                <div key={item.url} className="flex items-center gap-1 group">
                  <button
                    type="button"
                    onClick={() => navigate(item.url)}
                    className="flex-1 min-w-0 flex items-center gap-1.5 text-left px-1 py-1 hover:bg-[var(--win-select)] hover:text-[var(--win-select-text)] text-[11px]"
                  >
                    {item.iconUrl ? <SafeSiteIcon src={item.iconUrl} size={14} /> : <Win98Icon name="ie" size={14} />}
                    <span className="truncate">{item.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBookmark(item.url)}
                    title="Remove favorite"
                    className="px-1 text-[10px] text-[#666] hover:text-[#c00] opacity-70 group-hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              ))
            ) : globalHistory.length === 0 ? (
              <div className="text-[10.5px] text-[#666] p-1">No browsing history yet.</div>
            ) : (
              globalHistory.map((u, idx) => (
                <button
                  key={`${u}-${idx}`}
                  type="button"
                  onClick={() => navigate(u)}
                  className="w-full text-left px-1 py-1 truncate hover:bg-[var(--win-select)] hover:text-[var(--win-select-text)] text-[11px]"
                  title={u}
                >
                  {getTabLabel(u, installedApps)}
                </button>
              ))
            )}
          </div>
        )}
        <div className="win98-sunken flex-1 overflow-auto bg-white min-h-0 flex flex-col">
          {renderPage()}
        </div>
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between px-1 py-[2px] text-[11px] shrink-0 gap-1">
        <div className="win98-sunken-thin px-2 flex-1 truncate">
          {statusNotice || `${activeTab.loading ? 'Loading' : 'Done'} · ${currentUrl}`}
        </div>
        <div className="win98-sunken-thin px-2 whitespace-nowrap">
          {isInternalPortalUrl(currentUrl) ? 'Local Portal' : currentUrl.startsWith('https://') ? '🔒 HTTPS' : 'Internet Zone'}
        </div>
      </div>

      {/* Install Web Application Modal */}
      {installDraft && (
        <div className="absolute inset-0 z-50 bg-black/40 flex items-center justify-center p-3">
          <form
            onSubmit={confirmInstall}
            className="win98-raised bg-[var(--win-face)] text-black max-w-[430px] w-full shadow-xl"
          >
            <div className="bg-[#000080] text-white px-2.5 py-1 flex items-center justify-between text-[11.5px] font-bold">
              <span>Install Web Application</span>
              <button
                type="button"
                className="win98-btn px-1.5 py-0 text-[10px] text-black leading-tight"
                onClick={() => setInstallDraft(null)}
              >
                ×
              </button>
            </div>

            <div className="p-4 space-y-3 text-[11.5px]">
              <div className="flex items-center gap-3">
                <SafeSiteIcon src={installDraft.iconUrl} size={44} />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[13px] truncate">
                    {installDraft.name || 'New Web Application'}
                  </div>
                  <div className="text-[10.5px] text-[#555] truncate">
                    {installDraft.fetching
                      ? 'Reading site info & web manifest...'
                      : installDraft.manifestDetected
                        ? 'Web App Manifest detected'
                        : 'Ready to install'}
                  </div>
                </div>
              </div>

              {installDraft.error && (
                <div className="bg-[#fee2e2] border border-[#b91c1c] text-[#991b1b] px-2.5 py-1.5 text-[11px]">
                  {installDraft.error}
                </div>
              )}

              <div className="space-y-1">
                <label className="block font-bold text-[11px]">Website URL (https://)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={installDraft.url}
                    onChange={(e) =>
                      setInstallDraft((prev) =>
                        prev ? { ...prev, url: e.target.value, error: undefined } : null
                      )
                    }
                    placeholder="https://excalidraw.com"
                    className="win98-sunken bg-white flex-1 px-2 py-1 text-[11.5px]"
                    readOnly={!installDraft.editableUrl}
                  />
                  {installDraft.editableUrl && (
                    <button
                      type="button"
                      disabled={installDraft.fetching}
                      onClick={() => void inspectDraftUrl(installDraft.url, false)}
                      className="win98-btn px-2.5 py-1 text-[11px] shrink-0"
                    >
                      {installDraft.fetching ? '...' : 'Detect'}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-[11px]">Application Name</label>
                <input
                  type="text"
                  value={installDraft.name}
                  onChange={(e) =>
                    setInstallDraft((prev) => (prev ? { ...prev, name: e.target.value } : null))
                  }
                  placeholder="My Web App"
                  className="win98-sunken bg-white w-full px-2 py-1 text-[11.5px]"
                  maxLength={48}
                />
              </div>

              {!installDraft.embeddable && (
                <div className="bg-[#ffffe1] border border-[#808080] px-2.5 py-1.5 text-[10.5px] text-[#333]">
                  Note: This site blocks embedded windows ({installDraft.frameBlockReason || 'frame policy'}).
                  Recommended mode: <strong>New Browser Tab</strong>.
                </div>
              )}

              <div className="space-y-1">
                <label className="block font-bold text-[11px]">Launch Mode</label>
                <div className="flex flex-col gap-1.5 bg-white win98-sunken p-2">
                  <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                    <input
                      type="radio"
                      name="webapp-mode"
                      checked={installDraft.openMode === 'window'}
                      onChange={() =>
                        setInstallDraft((prev) => (prev ? { ...prev, openMode: 'window' } : null))
                      }
                    />
                    <span>Standalone Window (runs inside desktop)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                    <input
                      type="radio"
                      name="webapp-mode"
                      checked={installDraft.openMode === 'external'}
                      onChange={() =>
                        setInstallDraft((prev) => (prev ? { ...prev, openMode: 'external' } : null))
                      }
                    />
                    <span>New Browser Tab (best for sites that block embedding)</span>
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={installDraft.pinnedToDesktop}
                  onChange={(e) =>
                    setInstallDraft((prev) =>
                      prev ? { ...prev, pinnedToDesktop: e.target.checked } : null
                    )
                  }
                />
                <span>Create Desktop shortcut</span>
              </label>

              <div className="flex justify-end gap-2 pt-1 border-t border-[var(--win-shadow)]">
                <button
                  type="button"
                  className="win98-btn px-3 py-1"
                  onClick={() => setInstallDraft(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="win98-btn px-4 py-1 font-bold text-[#000080]"
                  disabled={installDraft.fetching}
                >
                  Install App
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Uninstall Confirmation Modal */}
      {confirmUninstallApp && (
        <div className="absolute inset-0 z-50 bg-black/40 flex items-center justify-center p-3">
          <div className="win98-raised bg-[var(--win-face)] text-black p-4 max-w-[340px] w-full space-y-3">
            <div className="flex items-center gap-2 font-bold text-[12px]">
              <Win98Icon name="msg-warning" size={22} />
              <span>Uninstall Web Application</span>
            </div>
            <p className="text-[11.5px] leading-relaxed">
              Remove <strong>{confirmUninstallApp.name}</strong> from your Start Menu and Desktop shortcuts?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="win98-btn px-3 py-1"
                onClick={() => setConfirmUninstallId(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="win98-btn px-3 py-1 font-bold text-[#991b1b]"
                onClick={handleUninstallConfirmed}
              >
                Uninstall
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InternetExplorerApp;
