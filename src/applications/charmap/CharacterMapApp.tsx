import React, { useState } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';

const CHARS = Array.from({ length: 192 }, (_, i) => {
  const code = i + 33;
  return code === 127 ? 0x2605 : code;
});

const EXTRA_SYMBOLS = [
  0x00a9, 0x00ae, 0x2122, 0x20ac, 0x00a3, 0x00a5, 0x00b0, 0x00b1, 0x00d7, 0x00f7,
  0x2660, 0x2663, 0x2665, 0x2666, 0x2600, 0x2601, 0x2602, 0x2605, 0x263a, 0x266b,
  0x03b1, 0x03b2, 0x03b3, 0x03b4, 0x03c0, 0x03a9, 0x221e, 0x2260, 0x2264, 0x2265,
  0x2190, 0x2191, 0x2192, 0x2193, 0x2713, 0x2717,
];

export const CharacterMapApp: React.FC<{ win: WindowInstance }> = () => {
  const showMessage = useOSStore((s) => s.showMessage);
  const [font, setFont] = useState('Arial');
  const [selectedCode, setSelectedCode] = useState(0x00a9);
  const [buffer, setBuffer] = useState('');

  const allCodes = [...CHARS, ...EXTRA_SYMBOLS];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buffer || String.fromCharCode(selectedCode));
      showMessage({ title: 'Character Map', message: 'Copied to clipboard!', severity: 'info' });
    } catch {
      showMessage({ title: 'Character Map', message: `Character: ${buffer || String.fromCharCode(selectedCode)}`, severity: 'info' });
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] p-2 gap-2 min-h-0">
      <div className="flex items-center gap-2">
        <label>Font:</label>
        <select value={font} onChange={(e) => setFont(e.target.value)} className="win98-sunken bg-white px-1 py-0.5 flex-1">
          <option value="Arial">Arial</option>
          <option value="Times New Roman">Times New Roman</option>
          <option value="Courier New">Courier New</option>
          <option value="Georgia">Georgia</option>
          <option value="Tahoma">Tahoma</option>
        </select>
        <div className="win98-sunken bg-white w-[42px] h-[42px] flex items-center justify-center text-[24px]" style={{ fontFamily: font }}>
          {String.fromCharCode(selectedCode)}
        </div>
      </div>

      <div className="win98-sunken bg-white flex-1 overflow-auto p-1">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(26px,1fr))] gap-[1px]">
          {allCodes.map((code, idx) => {
            const ch = String.fromCharCode(code);
            return (
              <button
                key={`${code}-${idx}`}
                type="button"
                onClick={() => setSelectedCode(code)}
                onDoubleClick={() => setBuffer((b) => b + ch)}
                className={`h-[26px] border border-[#d0d0d0] flex items-center justify-center text-[14px] ${
                  selectedCode === code ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : 'bg-white text-black'
                }`}
                style={{ fontFamily: font }}
                title={`U+${code.toString(16).toUpperCase().padStart(4, '0')}`}
              >
                {ch}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <label className="whitespace-nowrap">Characters to copy:</label>
        <input
          type="text"
          value={buffer}
          onChange={(e) => setBuffer(e.target.value)}
          className="win98-sunken bg-white flex-1 px-1.5 py-0.5"
          style={{ fontFamily: font }}
        />
        <button
          type="button"
          className="win98-btn px-3 py-0.5"
          onClick={() => setBuffer((b) => b + String.fromCharCode(selectedCode))}
        >
          Select
        </button>
        <button type="button" className="win98-btn px-3 py-0.5" onClick={handleCopy}>
          Copy
        </button>
      </div>
      <div className="text-[10px] text-[#404040]">
        U+{selectedCode.toString(16).toUpperCase().padStart(4, '0')} · Double-click a character to add it.
      </div>
    </div>
  );
};

export default CharacterMapApp;
