import React from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { soundEngine } from '../../utils/sounds';

export const VolumeControlApp: React.FC<{ win: WindowInstance }> = () => {
  const prefs = useOSStore((s) => s.preferences);
  const updatePreferences = useOSStore((s) => s.updatePreferences);

  const channels = [
    { label: 'Volume Control', key: 'masterVolume' as const, val: prefs.masterVolume },
    { label: 'Wave', key: 'waveVolume' as const, val: prefs.waveVolume },
    { label: 'SW Synth', key: 'synthVolume' as const, val: prefs.synthVolume },
    { label: 'CD Audio', key: 'cdVolume' as const, val: prefs.cdVolume },
  ];

  return (
    <div className="flex-1 flex bg-[var(--win-face)] p-2 gap-1">
      {channels.map((ch) => (
        <div key={ch.key} className="win98-raised-thin flex-1 p-2 flex flex-col items-center justify-between">
          <div className="text-[11px] font-bold text-center leading-tight h-[26px] flex items-center">{ch.label}</div>
          <div className="text-[10px] tabular-nums">{Math.round(ch.val * 100)}%</div>
          <div className="h-[115px] flex items-center justify-center">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ch.val}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updatePreferences({ [ch.key]: v, ...(ch.key === 'masterVolume' && v > 0 ? { muted: false } : {}) });
                soundEngine.play('click');
              }}
              className="win98-slider w-[104px]"
              style={{ transform: 'rotate(-90deg)' }}
            />
          </div>
          {ch.key === 'masterVolume' ? (
            <label className="flex items-center gap-1 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                className="win98-checkbox"
                checked={prefs.muted}
                onChange={(e) => updatePreferences({ muted: e.target.checked })}
              />
              Mute all
            </label>
          ) : (
            <button type="button" className="win98-btn px-2 py-0.5 text-[10px]" onClick={() => soundEngine.play('asterisk')}>
              Test
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default VolumeControlApp;
