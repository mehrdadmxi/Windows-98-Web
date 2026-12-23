import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import {
  InstalledWebApp,
  WEB_APPS_CHANGED_EVENT,
  findInstalledWebAppById,
  findInstalledWebAppByUrl,
  getFaviconForUrl,
  getHostLabel,
  isSafeHttpUrl,
  preconnectOrigin,
  uninstallWebApp,
  updateInstalledWebApp,
} from '../../utils/webApps';

export const InstalledWebAppWindow: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const openApp = useOSStore((s) => s.openApp);
  const closeWindow = useOSStore((s) => s.closeWindow);
  const desktopIcons = useOSStore((s) => s.desktopIcons);
  const addDesktopShortcut = useOSStore((s) => s.addDesktopShortcut);
  const removeDesktopIcon = useOSStore((s) => s.removeDesktopIcon);
  const updateWindowTitle = useOSStore((s) => s.updateWindowTitle);

  const resolveApp = (): InstalledWebApp | null => {
    const id = typeof win.params?.webAppId === 'string' ? win.params.webAppId : '';
    if (id) {
      const found = findInstalledWebAppById(id);
      if (found) return found;
    }
    const rawUrl = typeof win.params?.url === 'string' ? win.params.url : '';
    if (rawUrl && isSafeHttpUrl(rawUrl)) {
      const foundByUrl = findInstalledWebAppByUrl(rawUrl);
      if (foundByUrl) return foundByUrl;
      return {
        id: id || 'temp-web-app',
        name: win.params?.title || getHostLabel(rawUrl),
        url: rawUrl,
        iconUrl:
          typeof win.params?.webAppIconUrl === 'string' && isSafeHttpUrl(win.params.webAppIconUrl)
            ? win.params.webAppIconUrl
            : getFaviconForUrl(rawUrl),
        openMode: 'window',
        installedAt: Date.now(),
        pinnedToDesktop: false,
      };
    }
    return null;
  };

  const [app, setApp] = useState<InstalledWebApp | null>(() => resolveApp());
  const [reloadKey, setReloadKey] = useState(0);
  const [frameLoading, setFrameLoading] = useState(true);
  const [slowLoad, setSlowLoad] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const [confirmUninstall, setConfirmUninstall] = useState(false);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  const toggleFullscreen = () => {
    const el = frameRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const sync = () => {
      const next = resolveApp();
      setApp(next);
      if (next) {
        updateWindowTitle(win.id, next.name, 'ie');
      }
    };
    sync();
    window.addEventListener(WEB_APPS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(WEB_APPS_CHANGED_EVENT, sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.id, win.params?.webAppId, win.params?.url]);

  useEffect(() => {
    setIconFailed(false);
  }, [app?.iconUrl]);

  useEffect(() => {
    setFrameLoading(true);
    setSlowLoad(false);
    if (app?.url && isSafeHttpUrl(app.url)) {
      preconnectOrigin(app.url);
    }
    const timer = window.setTimeout(() => {
      setSlowLoad(true);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [reloadKey, app?.url, app?.openMode]);

  if (!app || !isSafeHttpUrl(app.url)) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white text-black p-6 text-center gap-3">
        <Win98Icon name="msg-info" size={32} />
        <div className="font-bold text-[13px]">Web application not found or uninstalled.</div>
        <div className="flex gap-2">
          <button
            type="button"
            className="win98-btn px-3 py-1"
            onClick={() => openApp('ie', { url: 'app://installed' })}
          >
            Manage Installed Apps
          </button>
          <button type="button" className="win98-btn px-3 py-1" onClick={() => closeWindow(win.id)}>
            Close Window
          </button>
        </div>
      </div>
    );
  }

  const isPersisted = !app.id.startsWith('temp-');
  const pinnedIcon = desktopIcons.find(
    (ic) => ic.appId === 'web-app' && ic.params?.webAppId === app.id
  );
  const isPinned = Boolean(pinnedIcon);
  const safeUrl = app.url;
  const safeIcon = app.iconUrl && isSafeHttpUrl(app.iconUrl) ? app.iconUrl : '';

  const togglePinDesktop = () => {
    if (!isPersisted) return;
    if (pinnedIcon) {
      removeDesktopIcon(pinnedIcon.id);
      updateInstalledWebApp(app.id, { pinnedToDesktop: false });
    } else {
      addDesktopShortcut({
        label: app.name,
        icon: 'ie',
        customIconUrl: safeIcon || undefined,
        appId: 'web-app',
        params: {
          webAppId: app.id,
          url: safeUrl,
          title: app.name,
          webAppIconUrl: safeIcon || undefined,
        },
      });
      updateInstalledWebApp(app.id, { pinnedToDesktop: true });
    }
  };

  const toggleOpenMode = () => {
    if (!isPersisted) return;
    const nextMode = app.openMode === 'window' ? 'external' : 'window';
    updateInstalledWebApp(app.id, { openMode: nextMode });
  };

  const handleConfirmUninstall = () => {
    if (pinnedIcon) {
      removeDesktopIcon(pinnedIcon.id);
    }
    if (isPersisted) {
      uninstallWebApp(app.id);
    }
    setConfirmUninstall(false);
    closeWindow(win.id);
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0 relative">
      {/* Compact App Toolbar */}
      <div className="flex items-center gap-1.5 px-2 py-1 border-b border-[var(--win-shadow)] shrink-0 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 mr-1">
          {safeIcon && !iconFailed ? (
            <img
              src={safeIcon}
              alt=""
              width={18}
              height={18}
              referrerPolicy="no-referrer"
              onError={() => setIconFailed(true)}
              className="w-[18px] h-[18px] object-contain rounded-[3px] bg-white shrink-0 border border-black/15"
            />
          ) : (
            <Win98Icon name="ie" size={18} />
          )}
          <span className="font-bold text-[11px] truncate max-w-[160px]">{app.name}</span>
          <span className="text-[10px] text-[#555] truncate hidden sm:inline">
            ({getHostLabel(safeUrl)})
          </span>
        </div>

        <div className="flex-1" />

        {app.openMode === 'window' && (
          <>
            <button
              type="button"
              className="win98-btn px-2 py-0.5 text-[11px]"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Reload web app"
            >
              ↻ Reload
            </button>
            <button
              type="button"
              className="win98-btn px-2 py-0.5 text-[11px]"
              onClick={toggleFullscreen}
              title="Toggle fullscreen"
            >
              ⛶ Fullscreen
            </button>
          </>
        )}

        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="win98-btn px-2 py-0.5 text-[11px] no-underline text-black inline-flex items-center gap-1"
          title="Open in a new browser tab"
        >
          ↗ New Tab
        </a>

        <button
          type="button"
          className="win98-btn px-2 py-0.5 text-[11px]"
          onClick={() => openApp('ie', { url: safeUrl })}
          title="Open inside Internet Explorer"
        >
          IE
        </button>

        {isPersisted && (
          <>
            <button
              type="button"
              className="win98-btn px-2 py-0.5 text-[11px]"
              onClick={togglePinDesktop}
              title={isPinned ? 'Remove Desktop shortcut' : 'Pin shortcut to Desktop'}
            >
              {isPinned ? 'Unpin' : 'Pin Desktop'}
            </button>
            <button
              type="button"
              className="win98-btn px-2 py-0.5 text-[11px]"
              onClick={toggleOpenMode}
              title="Toggle between In-Window and New Tab launch mode"
            >
              {app.openMode === 'window' ? 'External Mode' : 'Window Mode'}
            </button>
            <button
              type="button"
              className="win98-btn px-2 py-0.5 text-[11px] text-[#991b1b]"
              onClick={() => setConfirmUninstall(true)}
            >
              Uninstall
            </button>
          </>
        )}
      </div>

      {/* Main Content */}
      {app.openMode === 'external' ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#f4f7fb] text-[#0f172a] p-6 text-center gap-4">
          <div className="win98-raised bg-[var(--win-face)] p-6 max-w-[440px] w-full flex flex-col items-center gap-3">
            {safeIcon && !iconFailed ? (
              <img
                src={safeIcon}
                alt=""
                width={56}
                height={56}
                referrerPolicy="no-referrer"
                onError={() => setIconFailed(true)}
                className="w-[56px] h-[56px] object-contain rounded-[10px] bg-white p-1.5 border border-[#808080]"
              />
            ) : (
              <Win98Icon name="ie" size={48} />
            )}
            <div className="text-[16px] font-bold">{app.name}</div>
            <div className="text-[11px] text-[#475569] break-all">{safeUrl}</div>
            {app.description && (
              <p className="text-[11.5px] text-[#334155] leading-relaxed">{app.description}</p>
            )}
            <p className="text-[11px] bg-[#ffffe1] border border-[#808080] px-3 py-1.5 text-[#333] w-full">
              This app is configured to launch in a new browser tab so it runs without framing restrictions.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="win98-btn px-4 py-1.5 font-bold no-underline text-[#000080] text-[12px]"
              >
                Open {app.name} ↗
              </a>
              {isPersisted && (
                <button type="button" className="win98-btn px-3 py-1.5 text-[11px]" onClick={toggleOpenMode}>
                  Try In-Window Mode
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 bg-white relative">
          <div className="bg-[#ffffe1] border-b border-[#808080] px-2 py-0.5 text-[10px] flex items-center justify-between gap-2 shrink-0">
            <span className="truncate text-[#333]">
              {frameLoading
                ? slowLoad
                  ? `Still waiting for ${getHostLabel(safeUrl)}... Try Reload or New Tab if it appears blank.`
                  : `Fast-loading ${getHostLabel(safeUrl)}...`
                : `Running ${app.name} (${getHostLabel(safeUrl)}).`}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {frameLoading && slowLoad && (
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="text-[#000080] underline font-bold cursor-pointer"
                >
                  Retry
                </button>
              )}
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0000ee] underline whitespace-nowrap font-bold"
              >
                Open in New Tab ↗
              </a>
            </div>
          </div>
          {frameLoading && (
            <div className="h-[3px] w-full bg-[#dbeafe] overflow-hidden shrink-0">
              <div className="h-full w-1/3 bg-[#1d4ed8] animate-pulse" />
            </div>
          )}
          <iframe
            ref={frameRef}
            key={`${app.id}-${reloadKey}`}
            src={safeUrl}
            title={app.name}
            loading="eager"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-pointer-lock"
            referrerPolicy="no-referrer"
            allow="fullscreen; autoplay; gamepad; pointer-lock; accelerometer; gyroscope; clipboard-read; clipboard-write"
            onLoad={() => {
              setFrameLoading(false);
              setSlowLoad(false);
            }}
            className="flex-1 w-full border-0 bg-white"
          />
        </div>
      )}

      {/* Inline Uninstall Confirmation Modal */}
      {confirmUninstall && (
        <div className="absolute inset-0 z-50 bg-black/35 flex items-center justify-center p-3">
          <div className="win98-raised bg-[var(--win-face)] p-4 max-w-[340px] w-full space-y-3 text-black">
            <div className="flex items-center gap-2 font-bold text-[12px]">
              <Win98Icon name="msg-warning" size={22} />
              <span>Uninstall Web Application</span>
            </div>
            <p className="text-[11.5px] leading-relaxed">
              Remove <strong>{app.name}</strong> from your Start Menu and Desktop shortcuts?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="win98-btn px-3 py-1"
                onClick={() => setConfirmUninstall(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="win98-btn px-3 py-1 font-bold text-[#991b1b]"
                onClick={handleConfirmUninstall}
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

export default InstalledWebAppWindow;
