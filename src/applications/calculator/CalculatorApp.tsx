import React, { useEffect, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';

export const CalculatorApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const [display, setDisplay] = useState('0');
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [resetNext, setResetNext] = useState(false);
  const [memory, setMemory] = useState(0);

  const inputDigit = (d: string) => {
    if (resetNext || display === '0' || display === 'Cannot divide by zero' || display === 'Invalid input') {
      setDisplay(d === '.' ? '0.' : d);
      setResetNext(false);
    } else if (d === '.' && display.includes('.')) {
      return;
    } else {
      setDisplay(display + d);
    }
  };

  const compute = (a: number, b: number, operator: string): number => {
    switch (operator) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? NaN : a / b;
      default: return b;
    }
  };

  const applyOp = (nextOp: string) => {
    const val = parseFloat(display);
    if (Number.isNaN(val)) return;
    if (acc === null) {
      setAcc(val);
    } else if (op && !resetNext) {
      const res = compute(acc, val, op);
      setAcc(res);
      setDisplay(Number.isFinite(res) ? String(parseFloat(res.toPrecision(12))) : 'Cannot divide by zero');
    }
    setOp(nextOp);
    setResetNext(true);
  };

  const equals = () => {
    if (acc === null || !op) return;
    const val = parseFloat(display);
    const res = compute(acc, val, op);
    setDisplay(Number.isFinite(res) ? String(parseFloat(res.toPrecision(12))) : 'Cannot divide by zero');
    setAcc(null);
    setOp(null);
    setResetNext(true);
  };

  const clearAll = () => {
    setDisplay('0');
    setAcc(null);
    setOp(null);
    setResetNext(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key >= '0' && e.key <= '9') { e.preventDefault(); inputDigit(e.key); }
      else if (e.key === '.') { e.preventDefault(); inputDigit('.'); }
      else if (['+', '-', '*', '/'].includes(e.key)) { e.preventDefault(); applyOp(e.key); }
      else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); equals(); }
      else if (e.key === 'Escape') { e.preventDefault(); clearAll(); }
      else if (e.key === 'Backspace') { e.preventDefault(); setDisplay((d) => (d.length > 1 ? d.slice(0, -1) : '0')); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const btn = (label: string, onClick: () => void, color = '#000080', wide = false) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={`win98-btn h-[28px] font-bold text-[11px] ${wide ? 'col-span-2' : ''}`}
      style={{ color }}
    >
      {label}
    </button>
  );

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] p-2 gap-2 select-none">
      <div className="win98-sunken bg-white px-2 py-1.5 text-right text-[18px] font-mono tabular-nums truncate">
        {display}
      </div>

      <div className="grid grid-cols-[36px_1fr] gap-2">
        <div className="flex flex-col gap-1.5">
          <div className="win98-sunken h-[26px] flex items-center justify-center font-bold text-[11px]">
            {memory !== 0 ? 'M' : ''}
          </div>
          {btn('MC', () => setMemory(0), '#800000')}
          {btn('MR', () => { setDisplay(String(memory)); setResetNext(true); }, '#800000')}
          {btn('MS', () => setMemory(parseFloat(display) || 0), '#800000')}
          {btn('M+', () => setMemory((m) => m + (parseFloat(display) || 0)), '#800000')}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-3 gap-1.5">
            {btn('Back', () => setDisplay((d) => (d.length > 1 ? d.slice(0, -1) : '0')), '#800000')}
            {btn('CE', () => setDisplay('0'), '#800000')}
            {btn('C', clearAll, '#800000')}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {btn('7', () => inputDigit('7'))}
            {btn('8', () => inputDigit('8'))}
            {btn('9', () => inputDigit('9'))}
            {btn('/', () => applyOp('/'), '#ff0000')}
            {btn('sqrt', () => {
              const v = parseFloat(display);
              setDisplay(v < 0 ? 'Invalid input' : String(Math.sqrt(v)));
              setResetNext(true);
            }, '#000080')}

            {btn('4', () => inputDigit('4'))}
            {btn('5', () => inputDigit('5'))}
            {btn('6', () => inputDigit('6'))}
            {btn('*', () => applyOp('*'), '#ff0000')}
            {btn('%', () => {
              const v = parseFloat(display);
              setDisplay(String((acc !== null ? acc : 1) * (v / 100)));
              setResetNext(true);
            }, '#000080')}

            {btn('1', () => inputDigit('1'))}
            {btn('2', () => inputDigit('2'))}
            {btn('3', () => inputDigit('3'))}
            {btn('-', () => applyOp('-'), '#ff0000')}
            {btn('1/x', () => {
              const v = parseFloat(display);
              setDisplay(v === 0 ? 'Cannot divide by zero' : String(1 / v));
              setResetNext(true);
            }, '#000080')}

            {btn('0', () => inputDigit('0'))}
            {btn('+/-', () => setDisplay((d) => (d.startsWith('-') ? d.slice(1) : d === '0' ? '0' : '-' + d)))}
            {btn('.', () => inputDigit('.'))}
            {btn('+', () => applyOp('+'), '#ff0000')}
            {btn('=', equals, '#ff0000')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalculatorApp;
