import { useEffect, useState } from 'react';
import { vfs } from './filesystem/vfs';
import { loadCustomIconPack } from './utils/iconPackManager';
import { useOSStore } from './state/useOSStore';
import { Desktop } from './components/desktop/Desktop';
import { WindowManager } from './components/windows/WindowManager';
import { Taskbar } from './components/taskbar/Taskbar';
import { StartMenu } from './components/start-menu/StartMenu';
import { ContextMenu } from './components/desktop/ContextMenu';
import { AltTabSwitcher } from './components/desktop/AltTabSwitcher';
import { BootSequence } from './components/desktop/BootSequence';
import { WelcomeScreen } from './components/desktop/WelcomeScreen';
import { ShutdownScreen } from './components/desktop/ShutdownScreen';
import { ScreenSaver } from './components/desktop/ScreenSaver';
import { DesktopSheep } from './components/desktop/DesktopSheep';
import { SystemDialogs } from './components/dialogs/SystemDialogs';
import { LegalPage } from './components/legal/LegalPage';
import { normalizeRoutePath } from './config/legal';

export default function App() {
  const bootPhase = useOSStore((s) => s.bootPhase);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const setRecycleBinHasItems = useOSStore((s) => s.setRecycleBinHasItems);
  const closeAllMenus = useOSStore((s) => s.closeAllMenus);
  const openAltTab = useOSStore((s) => s.openAltTab);
  const cycleAltTab = useOSStore((s) => s.cycleAltTab);
  const commitAltTab = useOSStore((s) => s.commitAltTab);
  const cancelAltTab = useOSStore((s) => s.cancelAltTab);
  const altTabOpen = useOSStore((s) => s.altTabOpen);
  const screenSaverWaitMinutes = useOSStore((s) => s.preferences.screenSaverWaitMinutes);
  const screenSaver = useOSStore((s) => s.preferences.screenSaver);
  const crtEffect = useOSStore((s) => s.preferences.crtEffect);
  const setScreenSaverActive = useOSStore((s) => s.setScreenSaverActive);
  const [routePath, setRoutePath] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizeRoutePath(window.location.pathname) : '/'
  );

  useEffect(() => {
    const onPopState = () => setRoutePath(normalizeRoutePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Open Online Multiplayer Arcade automatically when a friend opens an invite link (?room=CODE)
  useEffect(() => {
    if (bootPhase !== 'desktop' || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const rawCode = params.get('room');
    if (!rawCode) return;
    const normalized = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (normalized.length === 6) {
      useOSStore.getState().openApp('online-arcade', { roomCode: normalized });
    }
    params.delete('room');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }, [bootPhase]);

  // Initialize IndexedDB Virtual File System & Custom Icon Pack
  useEffect(() => {
    let active = true;
    vfs.init().then(() => {
      if (!active) return;
      setRecycleBinHasItems(vfs.getTrashed().length > 0);
      bumpVfsVersion();
      useOSStore.getState().syncActiveProfileToRegistry();
    });
    loadCustomIconPack().then(() => {
      if (!active) return;
      useOSStore.getState().bumpCustomIconVersion();
    });
    const unsub = vfs.subscribe(() => {
      if (!active) return;
      setRecycleBinHasItems(vfs.getTrashed().length > 0);
      bumpVfsVersion();
    });
    return () => {
      active = false;
      unsub();
    };
  }, [bumpVfsVersion, setRecycleBinHasItems]);

  // Global keyboard shortcuts (Alt+Tab, Ctrl+Esc, Escape, Alt+F4)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Escape') {
        e.preventDefault();
        const st = useOSStore.getState();
        st.setStartMenuOpen(!st.startMenuOpen);
      } else if (e.key === 'Escape') {
        const st = useOSStore.getState();
        if (altTabOpen) cancelAltTab();
        else if (st.startMenuOpen || st.contextMenu || st.volumePopupOpen) closeAllMenus();
        else if (st.dialogs.length > 0) st.closeDialog(st.dialogs[st.dialogs.length - 1].id);
      } else if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        if (!altTabOpen) openAltTab();
        else cycleAltTab(e.shiftKey);
      } else if (e.altKey && e.key === 'F4') {
        const st = useOSStore.getState();
        if (st.dialogs.length > 0) {
          e.preventDefault();
          st.closeDialog(st.dialogs[st.dialogs.length - 1].id);
        } else if (st.activeWindowId) {
          e.preventDefault();
          st.closeWindow(st.activeWindowId);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && useOSStore.getState().altTabOpen) {
        commitAltTab();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [altTabOpen, openAltTab, cycleAltTab, commitAltTab, cancelAltTab, closeAllMenus]);

  // Screen saver idle timeout
  useEffect(() => {
    if (bootPhase !== 'desktop' || screenSaver === 'none' || screenSaverWaitMinutes <= 0) return;
    let timer = window.setTimeout(() => setScreenSaverActive(true), screenSaverWaitMinutes * 60 * 1000);
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => setScreenSaverActive(true), screenSaverWaitMinutes * 60 * 1000);
    };
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [bootPhase, screenSaver, screenSaverWaitMinutes, setScreenSaverActive]);

  if (routePath === '/privacy') {
    return <LegalPage page="privacy" />;
  }
  if (routePath === '/terms') {
    return <LegalPage page="terms" />;
  }

  if (bootPhase === 'booting') {
    return <BootSequence />;
  }

  return (
    <div className={`fixed inset-0 overflow-hidden bg-black ${crtEffect ? 'win98-crt-active' : ''}`}>
      <Desktop>
        <WindowManager />
      </Desktop>
      <Taskbar />
      <StartMenu />
      <ContextMenu />
      <AltTabSwitcher />
      <SystemDialogs />
      <WelcomeScreen />
      <ShutdownScreen />
      <DesktopSheep />
      <ScreenSaver />
      {crtEffect && <div className="win98-crt-overlay" aria-hidden="true" />}
    </div>
  );
}
