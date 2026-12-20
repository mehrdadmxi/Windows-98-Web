import React, { useEffect, useRef, useState } from 'react';
import { IconName, IconPackId, WindowInstance, WindowsEditionId } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { WALLPAPERS, getWallpaperStyle } from '../../utils/wallpapers';
import { COLOR_SCHEMES } from '../../utils/colorSchemes';
import { WINDOWS_EDITIONS, getEditionPreset } from '../../utils/windowsEditions';
import { soundEngine } from '../../utils/sounds';
import { vfs } from '../../filesystem/vfs';
import {
  clearCustomIconPack,
  getCustomIconMeta,
  importIconZip,
  setSingleCustomIcon,
} from '../../utils/iconPackManager';
import { UsersPanel } from './UsersPanel';

const PREVIEW_ICON_NAMES: Array<{ name: IconName; label: string }> = [
  { name: 'my-computer', label: 'My Computer' },
  { name: 'my-documents', label: 'Documents' },
  { name: 'folder', label: 'Folder' },
  { name: 'recycle-bin-empty', label: 'Recycle Bin' },
  { name: 'network', label: 'Network' },
  { name: 'ie', label: 'Explorer' },
  { name: 'drive-c', label: 'Local Disk' },
  { name: 'notepad', label: 'Notepad' },
  { name: 'control-panel', label: 'Control Panel' },
  { name: 'windows-flag', label: 'Windows' },
];

type PageId =
  | 'index'
  | 'edition'
  | 'display'
  | 'datetime'
  | 'mouse'
  | 'keyboard'
  | 'sounds'
  | 'add-remove'
  | 'regional'
  | 'internet'
  | 'system'
  | 'printers'
  | 'taskbar'
  | 'users';

const ITEMS: Array<{ id: PageId; label: string; icon: IconName }> = [
  { id: 'edition', label: 'Windows Edition & Themes', icon: 'windows-flag' },
  { id: 'users', label: 'Users', icon: 'users' },
  { id: 'display', label: 'Display', icon: 'display' },
  { id: 'datetime', label: 'Date/Time', icon: 'datetime' },
  { id: 'mouse', label: 'Mouse', icon: 'mouse' },
  { id: 'keyboard', label: 'Keyboard', icon: 'keyboard' },
  { id: 'sounds', label: 'Sounds', icon: 'sounds' },
  { id: 'taskbar', label: 'Taskbar & Start Menu', icon: 'taskbar-props' },
  { id: 'add-remove', label: 'Add/Remove Programs', icon: 'add-remove' },
  { id: 'regional', label: 'Regional Settings', icon: 'regional' },
  { id: 'internet', label: 'Internet Options', icon: 'internet-options' },
  { id: 'printers', label: 'Printers', icon: 'printer' },
  { id: 'system', label: 'System', icon: 'system' },
];

const ICON_PACK_LABELS: Record<IconPackId, string> = {
  win98: 'Windows 98 Classic',
  win2000: 'Windows 2000 Style',
  win7: 'Windows 7 Aero Glass',
  win10: 'Windows 10 Fluent',
  win11: 'Windows 11 Rounded',
  custom: 'Custom Imported Pack',
};

export const ControlPanelApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const prefs = useOSStore((s) => s.preferences);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const applyEditionPreset = useOSStore((s) => s.applyEditionPreset);
  const resetPreferences = useOSStore((s) => s.resetPreferences);
  const bumpCustomIconVersion = useOSStore((s) => s.bumpCustomIconVersion);
  const customIconVersion = useOSStore((s) => s.customIconVersion);
  const setScreenSaverActive = useOSStore((s) => s.setScreenSaverActive);
  const showMessage = useOSStore((s) => s.showMessage);

  const [page, setPage] = useState<PageId>((win.params?.controlPanelPage as PageId) || 'index');
  const initialTab = win.params?.tab;
  const [displayTab, setDisplayTab] = useState<'bg' | 'saver' | 'appearance' | 'icons' | 'boot'>(
    initialTab === 'bg' || initialTab === 'saver' || initialTab === 'appearance' || initialTab === 'icons' || initialTab === 'boot'
      ? initialTab
      : 'bg'
  );
  const [importingZip, setImportingZip] = useState(false);
  const [pendingSingleIcon, setPendingSingleIcon] = useState<IconName | null>(null);
  const [selectedEditionId, setSelectedEditionId] = useState<WindowsEditionId>(prefs.windowsEdition);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const singleIconInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedEditionId(prefs.windowsEdition);
  }, [prefs.windowsEdition]);

  useEffect(() => {
    if (win.params?.controlPanelPage) {
      setPage(win.params.controlPanelPage as PageId);
    }
    const t = win.params?.tab;
    if (t === 'bg' || t === 'saver' || t === 'appearance' || t === 'icons' || t === 'boot') {
      setDisplayTab(t);
    }
  }, [win.params?.controlPanelPage, win.params?.tab]);

  const previewStyle = getWallpaperStyle(prefs.wallpaperId, prefs.wallpaperMode, prefs.desktopColor);
  const customMeta = customIconVersion >= 0 ? getCustomIconMeta() : null;

  const handleZipSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingZip(true);
    try {
      const result = await importIconZip(file);
      bumpCustomIconVersion();
      if (result.matched > 0) {
        updatePreferences({ iconPack: 'custom' });
        showMessage({
          title: 'Icon Pack Imported',
          message: `Matched and loaded ${result.matched} icon(s) from "${file.name}" (${result.totalImages} image file(s) scanned).\n\nYour imported icons are saved locally in your browser.`,
          severity: 'info',
        });
      } else {
        showMessage({
          title: 'Icon Pack Importer',
          message: `Found ${result.totalImages} image file(s) in "${file.name}", but none matched standard Windows icon names. You can click any icon tile below to assign an .ico or .png file manually.`,
          severity: 'warning',
        });
      }
    } catch {
      showMessage({
        title: 'Import Error',
        message: 'Could not read that .zip file. Please select a valid ZIP archive containing .ico, .png, .gif, or .svg icons.',
        severity: 'error',
      });
    } finally {
      setImportingZip(false);
    }
  };

  const handleSingleIconSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetName = pendingSingleIcon;
    setPendingSingleIcon(null);
    if (!file || !targetName) return;
    const ok = await setSingleCustomIcon(targetName, file);
    if (ok) {
      bumpCustomIconVersion();
      updatePreferences({ iconPack: 'custom' });
    } else {
      showMessage({
        title: 'Icon Error',
        message: 'Please select a valid .ico, .png, .gif, or .svg image file under 2 MB.',
        severity: 'warning',
      });
    }
  };

  const handleClearCustomPack = async () => {
    await clearCustomIconPack();
    bumpCustomIconVersion();
    if (prefs.iconPack === 'custom') {
      updatePreferences({ iconPack: 'win2000' });
    }
    showMessage({
      title: 'Icon Pack',
      message: 'Custom imported icons have been removed. Switched back to Windows 2000 icons.',
      severity: 'info',
    });
  };

  const renderPage = () => {
    if (page === 'edition') {
      const selectedPreset = getEditionPreset(selectedEditionId);
      const activePreset = getEditionPreset(prefs.windowsEdition);
      return (
        <div className="flex-1 flex flex-col p-2.5 gap-2.5 overflow-auto min-h-0">
          <div className="win98-raised px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-[12px]">Windows Edition & Visual Theme</div>
              <div className="text-[11px] text-[#505050]">
                Active: <strong>{activePreset.name}</strong> ({activePreset.versionLabel}) — Icons: <strong>{ICON_PACK_LABELS[prefs.iconPack]}</strong>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="win98-btn px-2.5 py-1 text-[11px]"
                onClick={() => {
                  setPage('display');
                  setDisplayTab('icons');
                }}
              >
                Customize Icons...
              </button>
              <button
                type="button"
                className="win98-btn px-2.5 py-1 text-[11px]"
                onClick={() => {
                  setPage('display');
                  setDisplayTab('bg');
                }}
              >
                Wallpapers...
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {WINDOWS_EDITIONS.map((ed) => {
              const isSelected = selectedEditionId === ed.id;
              const isActive = prefs.windowsEdition === ed.id;
              const thumbStyle = getWallpaperStyle(ed.defaultWallpaperId, 'fill', ed.defaultDesktopColor);

              return (
                <button
                  key={ed.id}
                  type="button"
                  onClick={() => setSelectedEditionId(ed.id)}
                  onDoubleClick={() => applyEditionPreset(ed.id, 'all')}
                  className={`text-left flex flex-col overflow-hidden transition-all cursor-default ${
                    isSelected
                      ? 'outline-2 outline-[var(--win-select)] ring-1 ring-[var(--win-select)] bg-white'
                      : 'border border-[var(--win-shadow)] bg-white hover:bg-[#f4f8ff]'
                  }`}
                  style={{ borderRadius: ed.previewWindowRadius > 0 ? 6 : 0 }}
                >
                  {/* Live Mini Desktop Preview */}
                  <div
                    className="relative w-full h-[106px] overflow-hidden border-b border-black/15"
                    style={thumbStyle}
                  >
                    {/* Mini Icons */}
                    <div className="absolute top-2 left-2 flex flex-col gap-1.5">
                      <Win98Icon name="my-computer" size={18} packOverride={ed.defaultIconPack} />
                      <Win98Icon name="folder" size={18} packOverride={ed.defaultIconPack} />
                      <Win98Icon name="recycle-bin-empty" size={18} packOverride={ed.defaultIconPack} />
                    </div>

                    {/* Mini Window Chrome */}
                    <div
                      className="absolute right-2.5 top-3.5 w-[112px] h-[58px] overflow-hidden shadow-md border border-black/30 flex flex-col"
                      style={{
                        background: ed.previewWindowBg,
                        borderRadius: ed.previewWindowRadius > 0 ? Math.min(ed.previewWindowRadius, 6) : 0,
                      }}
                    >
                      <div
                        className="h-[13px] px-1.5 flex items-center justify-between text-[7.5px] text-white font-bold shrink-0"
                        style={{
                          background:
                            ed.id === 'win7'
                              ? 'linear-gradient(180deg, rgba(160,205,245,0.92), rgba(43,130,217,0.85))'
                              : ed.id === 'win11'
                              ? '#f3f3f3'
                              : ed.id === 'win10'
                              ? '#ffffff'
                              : ed.previewAccent,
                          color: ed.id === 'win10' || ed.id === 'win11' ? '#1a1a1a' : '#ffffff',
                          borderBottom: ed.id === 'win10' || ed.id === 'win11' ? '1px solid rgba(0,0,0,0.08)' : 'none',
                        }}
                      >
                        <span>{ed.shortName}</span>
                        <span className="flex items-center gap-[2px] text-[7px] opacity-80">
                          <span>–</span>
                          <span>□</span>
                          <span style={{ color: ed.id === 'win7' ? '#fecaca' : undefined }}>×</span>
                        </span>
                      </div>
                      <div className="flex-1 p-1.5 flex items-center justify-center gap-1.5">
                        <Win98Icon name="ie" size={16} packOverride={ed.defaultIconPack} />
                        <Win98Icon name="notepad" size={16} packOverride={ed.defaultIconPack} />
                        <Win98Icon name="control-panel" size={16} packOverride={ed.defaultIconPack} />
                      </div>
                    </div>

                    {/* Mini Taskbar */}
                    <div
                      className="absolute bottom-0 left-0 right-0 flex items-center px-1.5 gap-1 border-t border-white/25"
                      style={{
                        height: ed.id === 'win11' ? 18 : 15,
                        background: ed.previewTaskbarBg,
                        justifyContent: ed.id === 'win11' ? 'center' : 'flex-start',
                      }}
                    >
                      {ed.id === 'win7' ? (
                        <div className="w-[11px] h-[11px] rounded-full bg-gradient-to-b from-[#7ad2ff] via-[#1c89d9] to-[#0a4b88] border border-white/60 shrink-0" />
                      ) : (
                        <Win98Icon name="windows-flag" size={11} packOverride={ed.defaultIconPack} />
                      )}
                      <div
                        className="h-[8px] w-[28px] shrink-0"
                        style={{
                          background:
                            ed.id === 'win11'
                              ? 'rgba(0,103,192,0.22)'
                              : ed.id === 'win10'
                              ? 'rgba(255,255,255,0.22)'
                              : ed.id === 'win7'
                              ? 'rgba(255,255,255,0.4)'
                              : 'rgba(255,255,255,0.75)',
                          borderRadius: ed.id === 'win11' ? 3 : ed.id === 'win7' ? 2 : 0,
                          borderBottom: ed.id === 'win10' ? '1.5px solid #60cdff' : undefined,
                        }}
                      />
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-1 text-[#1a1a1a]">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[12px]">{ed.name}</span>
                        <span className="text-[10px] text-[#64748b] tabular-nums">
                          {isActive ? 'Active' : ed.era}
                        </span>
                      </div>
                      <p className="text-[10.5px] leading-snug text-[#4b5563] mt-1">
                        {ed.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Action Bar for Selected Edition */}
          <div className="win98-raised p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Win98Icon name="windows-flag" size={28} packOverride={selectedPreset.defaultIconPack} />
              <div className="leading-tight">
                <div className="font-bold text-[12px]">
                  Selected: {selectedPreset.name}
                  {prefs.windowsEdition === selectedPreset.id ? ' (Currently Active)' : ''}
                </div>
                <div className="text-[10.5px] text-[#505050]">
                  {selectedPreset.versionLabel} — Includes custom window chrome, taskbar, Start Menu, wallpaper & SVG icons.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 shrink-0">
              <button
                type="button"
                className="win98-btn px-3 py-1 font-bold"
                onClick={() => applyEditionPreset(selectedPreset.id, 'all')}
              >
                Apply Complete Edition
              </button>
              <button
                type="button"
                className="win98-btn px-2.5 py-1"
                onClick={() => applyEditionPreset(selectedPreset.id, 'theme')}
              >
                Theme Only
              </button>
              <button
                type="button"
                className="win98-btn px-2.5 py-1"
                onClick={() => applyEditionPreset(selectedPreset.id, 'icons')}
              >
                Icons Only
              </button>
              <button
                type="button"
                className="win98-btn px-2.5 py-1"
                onClick={() => applyEditionPreset(selectedPreset.id, 'wallpaper')}
              >
                Wallpaper Only
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (page === 'index') {
      return (
        <div className="win98-sunken flex-1 bg-white p-3 overflow-auto">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3">
            {ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onDoubleClick={() => setPage(item.id)}
                onClick={() => setPage(item.id)}
                className="flex flex-col items-center gap-1.5 p-2 hover:bg-[#eef4ff] cursor-default"
              >
                <Win98Icon name={item.icon} size={32} />
                <span className="text-center text-[11px] leading-tight">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (page === 'display') {
      return (
        <div className="flex-1 flex flex-col p-2 gap-2 overflow-auto">
          <div className="flex gap-[2px] border-b border-[var(--win-shadow)]">
            {([
              ['bg', 'Background'],
              ['saver', 'Screen Saver'],
              ['appearance', 'Appearance'],
              ['icons', 'Icons'],
              ['boot', 'Startup'],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDisplayTab(k)}
                className={`win98-tab ${displayTab === k ? 'win98-tab-active font-bold' : ''}`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="win98-raised flex-1 p-3 overflow-auto">
            {displayTab === 'bg' && (
              <div className="space-y-3">
                <div className="flex justify-center">
                  <div className="win98-raised p-2 bg-[#c0c0c0] w-[220px]">
                    <div className="w-full h-[126px] border-2 border-[#404040]" style={previewStyle} />
                  </div>
                </div>
                <div className="grid sm:grid-cols-[1fr_140px] gap-2">
                  <div>
                    <label className="block mb-1 font-bold">Wallpaper:</label>
                    <div className="win98-sunken bg-white h-[120px] overflow-auto p-0.5">
                      {WALLPAPERS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => updatePreferences({ wallpaperId: w.id })}
                          className={`w-full text-left px-2 py-[2px] ${
                            prefs.wallpaperId === w.id ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
                          }`}
                        >
                          {w.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="block mb-1 font-bold">Display:</label>
                      <select
                        value={prefs.wallpaperMode}
                        onChange={(e) => updatePreferences({ wallpaperMode: e.target.value as 'fill' | 'center' | 'tile' })}
                        className="win98-sunken bg-white w-full px-1 py-0.5"
                      >
                        <option value="fill">Stretch / Fill</option>
                        <option value="center">Center</option>
                        <option value="tile">Tile</option>
                      </select>
                    </div>
                    <div>
                      <label className="block mb-1 font-bold">Desktop Color:</label>
                      <input
                        type="color"
                        value={prefs.desktopColor}
                        onChange={(e) => updatePreferences({ desktopColor: e.target.value })}
                        className="w-full h-[26px] win98-btn p-0 cursor-pointer"
                      />
                    </div>
                    <button type="button" className="win98-btn w-full py-1" onClick={() => updatePreferences({ wallpaperId: 'none', desktopColor: '#008080' })}>
                      Classic Teal
                    </button>
                  </div>
                </div>
              </div>
            )}

            {displayTab === 'saver' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold mb-1">Screen Saver:</label>
                  <select
                    value={prefs.screenSaver}
                    onChange={(e) => updatePreferences({ screenSaver: e.target.value as typeof prefs.screenSaver })}
                    className="win98-sunken bg-white w-full max-w-[260px] px-1.5 py-1"
                  >
                    <option value="none">(None)</option>
                    <option value="starfield">Starfield Simulation</option>
                    <option value="mystify">Mystify Your Mind</option>
                    <option value="marquee">Scrolling Marquee</option>
                    <option value="pipes">Colorful Pipes</option>
                    <option value="flowerbox">3D Flower Box</option>
                  </select>
                </div>
                {prefs.screenSaver === 'marquee' && (
                  <div>
                    <label className="block mb-1">Marquee Text:</label>
                    <input
                      type="text"
                      value={prefs.screenSaverText}
                      onChange={(e) => updatePreferences({ screenSaverText: e.target.value })}
                      className="win98-sunken bg-white px-2 py-1 w-full max-w-[260px]"
                    />
                  </div>
                )}
                <button type="button" className="win98-btn px-4 py-1" onClick={() => setScreenSaverActive(true)}>
                  Preview Screen Saver
                </button>
              </div>
            )}

            {displayTab === 'appearance' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold mb-1">Color Scheme:</label>
                  <select
                    value={prefs.colorSchemeId}
                    onChange={(e) => updatePreferences({ colorSchemeId: e.target.value })}
                    className="win98-sunken bg-white w-full max-w-[280px] px-1.5 py-1"
                  >
                    {COLOR_SCHEMES.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Desktop Icon Size:</label>
                  <select
                    value={prefs.iconSize}
                    onChange={(e) => updatePreferences({ iconSize: e.target.value as 'normal' | 'large' })}
                    className="win98-sunken bg-white px-1.5 py-1"
                  >
                    <option value="normal">Standard (32×32)</option>
                    <option value="large">Large (40×40)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    className="win98-checkbox"
                    checked={prefs.crtEffect}
                    onChange={(e) => updatePreferences({ crtEffect: e.target.checked })}
                  />
                  Enable CRT monitor scanlines and phosphor glow
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => setPage('edition')}>
                    Windows Edition & Themes...
                  </button>
                  <button type="button" className="win98-btn px-3 py-1" onClick={() => setDisplayTab('icons')}>
                    Icon Pack...
                  </button>
                  <button type="button" className="win98-btn px-3 py-1" onClick={resetPreferences}>
                    Restore Defaults
                  </button>
                </div>
              </div>
            )}

            {displayTab === 'icons' && (
              <div className="space-y-3">
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  onChange={handleZipSelected}
                  className="hidden"
                />
                <input
                  ref={singleIconInputRef}
                  type="file"
                  accept=".ico,.png,.gif,.svg,image/x-icon,image/png,image/gif,image/svg+xml"
                  onChange={handleSingleIconSelected}
                  className="hidden"
                />

                <div>
                  <div className="font-bold mb-1.5">System Icon Pack:</div>
                  <div className="space-y-1.5">
                    {([
                      ['win98', 'Windows 98 Classic', 'Original flat 16-color/pixel-art Windows 98 icons'],
                      ['win2000', 'Windows 2000 Style', 'Built-in 256-color isometric Windows 2000 style icons'],
                      ['win7', 'Windows 7 Aero Glass', 'Glossy 3D Aero glass icons with luminous gradients'],
                      ['win10', 'Windows 10 Fluent', 'Crisp flat geometric Fluent/Metro system icons'],
                      ['win11', 'Windows 11 Rounded', 'Soft rounded 2.5D Fluent gradient icons'],
                      ['custom', 'Custom Imported Pack (.zip)', customMeta ? `${customMeta.count} icon(s) from ${customMeta.fileName}` : 'Import your own Windows .zip icon pack below'],
                    ] as Array<[IconPackId, string, string]>).map(([id, title, desc]) => (
                      <label key={id} className="flex items-start gap-2 cursor-pointer p-1 hover:bg-[#efefef]">
                        <input
                          type="radio"
                          name="win98-icon-pack"
                          className="win98-radio mt-0.5"
                          checked={prefs.iconPack === id}
                          onChange={() => updatePreferences({ iconPack: id })}
                        />
                        <div className="leading-tight flex-1">
                          <div className="font-bold text-[11px]">{title}</div>
                          <div className="text-[10px] text-[#505050]">{desc}</div>
                        </div>
                        {id !== 'custom' && (
                          <div className="flex items-center gap-1 shrink-0 self-center">
                            <Win98Icon name="my-computer" size={18} packOverride={id} />
                            <Win98Icon name="folder" size={18} packOverride={id} />
                          </div>
                        )}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-[11px]">Preview (click an icon to replace it):</span>
                    <span className="text-[10px] text-[#505050]">
                      Active: {ICON_PACK_LABELS[prefs.iconPack]}
                    </span>
                  </div>
                  <div className="win98-sunken bg-white p-2 grid grid-cols-5 gap-2">
                    {PREVIEW_ICON_NAMES.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => {
                          setPendingSingleIcon(item.name);
                          singleIconInputRef.current?.click();
                        }}
                        title={`Click to replace "${item.label}" with a local .ico / .png / .svg file`}
                        className="flex flex-col items-center gap-1 p-1 hover:bg-[#e8f0ff] border border-transparent hover:border-[#316ac5]"
                      >
                        <Win98Icon name={item.name} size={32} />
                        <span className="text-[10px] leading-tight text-center truncate w-full">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <button
                    type="button"
                    className="win98-btn px-3 py-1 font-bold"
                    disabled={importingZip}
                    onClick={() => zipInputRef.current?.click()}
                  >
                    {importingZip ? 'Importing ZIP...' : 'Import Icon Pack (.zip)...'}
                  </button>
                  {customMeta && (
                    <button
                      type="button"
                      className="win98-btn px-3 py-1"
                      onClick={handleClearCustomPack}
                    >
                      Clear Imported Pack
                    </button>
                  )}
                </div>

                <div className="win98-sunken bg-[#ffffe1] p-2 text-[10px] leading-snug text-[#222]">
                  Tip: You can import a downloaded Windows 2000 icon pack (.zip containing .ico/.png/.svg files) directly here. Everything runs locally in your browser and persists in IndexedDB — no files are uploaded.
                </div>
              </div>
            )}

            {displayTab === 'boot' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="win98-checkbox" checked={prefs.showBootSequence} onChange={(e) => updatePreferences({ showBootSequence: e.target.checked })} />
                  Show {getEditionPreset(prefs.windowsEdition).name} startup boot sequence on load
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="win98-checkbox" checked={prefs.showWelcomeOnStart} onChange={(e) => updatePreferences({ showWelcomeOnStart: e.target.checked })} />
                  Show Welcome dialog after startup
                </label>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (page === 'sounds') {
      return (
        <div className="win98-raised m-2 p-3 space-y-3 flex-1">
          <label className="flex items-center gap-2 cursor-pointer font-bold">
            <input type="checkbox" className="win98-checkbox" checked={prefs.soundEnabled} onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })} />
            Enable system sound effects
          </label>
          <div>
            <label className="block mb-1 font-bold">Sound Scheme:</label>
            <select
              value={prefs.soundScheme}
              onChange={(e) => updatePreferences({ soundScheme: e.target.value as typeof prefs.soundScheme })}
              className="win98-sunken bg-white px-1.5 py-1 w-[220px]"
            >
              <option value="windows-standard">Windows Standard</option>
              <option value="retro-beeps">Retro Square Beeps</option>
              <option value="silent">No Sounds</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            {(['startup', 'shutdown', 'error', 'warning', 'info', 'menu'] as const).map((evt) => (
              <button key={evt} type="button" className="win98-btn px-3 py-1 capitalize" onClick={() => soundEngine.play(evt)}>
                Test {evt}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (page === 'taskbar') {
      return (
        <div className="win98-raised m-2 p-3 space-y-3 flex-1">
          <div>
            <label className="block font-bold mb-1">Taskbar Position:</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" className="win98-radio" checked={prefs.taskbarPosition === 'bottom'} onChange={() => updatePreferences({ taskbarPosition: 'bottom' })} />
                Bottom
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" className="win98-radio" checked={prefs.taskbarPosition === 'top'} onChange={() => updatePreferences({ taskbarPosition: 'top' })} />
                Top
              </label>
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="win98-checkbox" checked={prefs.taskbarAutoHide} onChange={(e) => updatePreferences({ taskbarAutoHide: e.target.checked })} />
            Auto hide taskbar (move pointer to screen edge to reveal)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="win98-checkbox" checked={prefs.taskbarShowClock} onChange={(e) => updatePreferences({ taskbarShowClock: e.target.checked })} />
            Show clock on system tray
          </label>
        </div>
      );
    }

    if (page === 'datetime') {
      const now = new Date(Date.now() + prefs.dateOffsetMs);
      return (
        <div className="win98-raised m-2 p-3 space-y-3 flex-1">
          <div className="text-[14px] font-bold">{now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
          <div className="text-[24px] font-mono tabular-nums win98-sunken bg-white inline-block px-4 py-2">{now.toLocaleTimeString()}</div>
          <div className="text-[11px] text-[#505050]">Synchronized with your browser clock.</div>
        </div>
      );
    }

    if (page === 'users') {
      return <UsersPanel />;
    }

    if (page === 'system') {
      return (
        <div className="win98-raised m-2 p-3 flex gap-4 flex-1">
          <Win98Icon name="my-computer" size={56} />
          <div className="space-y-2 text-[11px]">
            <div className="font-bold text-[13px]">System:</div>
            <div className="pl-3">
              Microsoft {getEditionPreset(prefs.windowsEdition).name}
              <br />
              {getEditionPreset(prefs.windowsEdition).versionLabel}
            </div>
            <div className="pt-1">
              <button type="button" className="win98-btn px-2.5 py-0.5 text-[11px]" onClick={() => setPage('edition')}>
                Change Windows Edition...
              </button>
            </div>
            <div className="font-bold text-[13px]">Registered to:</div>
            <div className="pl-3">
              <input
                type="text"
                value={prefs.userName}
                onChange={(e) => updatePreferences({ userName: e.target.value })}
                className="win98-sunken bg-white px-1.5 py-0.5"
              />
            </div>
            <div className="font-bold text-[13px]">Virtual Storage:</div>
            <div className="pl-3 tabular-nums">IndexedDB Used: {vfs.formatSize(vfs.getTotalUsedBytes())}</div>
          </div>
        </div>
      );
    }

    if (page === 'mouse' || page === 'keyboard' || page === 'regional' || page === 'internet' || page === 'printers' || page === 'add-remove') {
      return (
        <div className="win98-raised m-2 p-3 space-y-3 flex-1 overflow-auto">
          <div className="font-bold text-[13px] capitalize">{page.replace('-', ' / ')} Settings</div>
          {page === 'mouse' && (
            <>
              <div>
                <label className="block mb-1">Double-click speed ({prefs.mouseDoubleClickMs}ms):</label>
                <input type="range" min={200} max={700} step={20} value={prefs.mouseDoubleClickMs} onChange={(e) => updatePreferences({ mouseDoubleClickMs: Number(e.target.value) })} className="win98-slider w-[220px]" />
              </div>
              <div>
                <label className="block mb-1">Pointer speed ({prefs.mouseSpeed}):</label>
                <input type="range" min={1} max={10} value={prefs.mouseSpeed} onChange={(e) => updatePreferences({ mouseSpeed: Number(e.target.value) })} className="win98-slider w-[220px]" />
              </div>
            </>
          )}
          {page === 'keyboard' && (
            <>
              <div>
                <label className="block mb-1">Repeat delay ({prefs.keyboardRepeatDelay}):</label>
                <input type="range" min={1} max={4} value={prefs.keyboardRepeatDelay} onChange={(e) => updatePreferences({ keyboardRepeatDelay: Number(e.target.value) })} className="win98-slider w-[220px]" />
              </div>
              <div>
                <label className="block mb-1">Repeat rate ({prefs.keyboardRepeatRate}):</label>
                <input type="range" min={1} max={10} value={prefs.keyboardRepeatRate} onChange={(e) => updatePreferences({ keyboardRepeatRate: Number(e.target.value) })} className="win98-slider w-[220px]" />
              </div>
            </>
          )}
          {page === 'regional' && (
            <select value={prefs.regionalFormat} onChange={(e) => updatePreferences({ regionalFormat: e.target.value })} className="win98-sunken bg-white px-2 py-1">
              <option>English (United States)</option>
              <option>English (United Kingdom)</option>
              <option>Français (France)</option>
              <option>Deutsch (Deutschland)</option>
              <option>日本語 (日本)</option>
            </select>
          )}
          {page === 'internet' && (
            <div className="space-y-2">
              <label className="block font-bold">Home page URL:</label>
              <input type="text" value={prefs.internetHomeUrl} onChange={(e) => updatePreferences({ internetHomeUrl: e.target.value })} className="win98-sunken bg-white px-2 py-1 w-full max-w-[320px]" />
            </div>
          )}
          {page === 'printers' && (
            <div className="flex items-center gap-3">
              <Win98Icon name="printer" size={32} />
              <div>
                <div className="font-bold">Generic / PDF Browser Printer</div>
                <button type="button" className="win98-btn px-3 py-0.5 mt-1" onClick={() => showMessage({ title: 'Printers', message: 'Test page queued locally (use Ctrl+P to print).', severity: 'info' })}>
                  Print Test Page
                </button>
              </div>
            </div>
          )}
          {page === 'add-remove' && (
            <div className="win98-sunken bg-white p-2 space-y-1 text-[11px]">
              {['Windows 98 Accessories Pack', 'Microsoft Internet Explorer 5', 'Outlook Express 5', 'Classic Games Collection (5 games)', '3D Pinball - Space Cadet'].map((app) => (
                <div key={app} className="px-2 py-1 border-b border-[#efefef]">{app}</div>
              ))}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <div className="flex items-center gap-1.5 px-1.5 py-1 border-b border-[var(--win-shadow)] shrink-0">
        {page !== 'index' && (
          <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setPage('index')}>
            ← All Control Panel Items
          </button>
        )}
        <span className="font-bold ml-1">
          {page === 'index' ? 'Control Panel' : ITEMS.find((i) => i.id === page)?.label}
        </span>
      </div>
      {renderPage()}
    </div>
  );
};

export default ControlPanelApp;
