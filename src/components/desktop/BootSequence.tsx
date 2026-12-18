import React, { useEffect, useState } from 'react';
import { useOSStore } from '../../state/useOSStore';
import { soundEngine } from '../../utils/sounds';
import { getRequireLogonOnStart } from '../../utils/userProfiles';

export const BootSequence: React.FC = () => {
  const setBootPhase = useOSStore((s) => s.setBootPhase);
  const setShowWelcome = useOSStore((s) => s.setShowWelcome);
  const showWelcomeOnStart = useOSStore((s) => s.preferences.showWelcomeOnStart);
  const [stage, setStage] = useState<'bios' | 'splash' | 'fade'>('bios');

  const finishBoot = () => {
    if (getRequireLogonOnStart()) {
      setBootPhase('logged_off');
    } else {
      soundEngine.play('startup');
      setBootPhase('desktop');
      if (showWelcomeOnStart) setShowWelcome(true);
    }
  };

  useEffect(() => {
    const t1 = setTimeout(() => setStage('splash'), 900);
    const t2 = setTimeout(() => setStage('fade'), 3400);
    const t3 = setTimeout(() => {
      if (getRequireLogonOnStart()) {
        setBootPhase('logged_off');
      } else {
        soundEngine.play('startup');
        setBootPhase('desktop');
        if (showWelcomeOnStart) setShowWelcome(true);
      }
    }, 3900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [setBootPhase, setShowWelcome, showWelcomeOnStart]);

  const skip = () => {
    finishBoot();
  };

  if (stage === 'bios') {
    return (
      <div
        className="fixed inset-0 bg-black text-[#c0c0c0] p-6 font-mono text-[13px] leading-relaxed flex flex-col justify-between cursor-pointer"
        onClick={skip}
      >
        <div>
          <p className="text-white">PhoenixBIOS 4.0 Release 6.0</p>
          <p>Processor: Pentium II 350 MHz</p>
          <p>Memory Test: 131072K OK</p>
          <p className="mt-4">Detecting Primary Master ... Virtual HDD C:</p>
          <p>Detecting Secondary Master ... Virtual CD-ROM D:</p>
          <p className="mt-4">Starting Windows 98...</p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            skip();
          }}
          className="self-end text-[#808080] hover:text-white underline text-[11px] font-sans"
        >
          Skip startup sequence
        </button>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 flex flex-col items-center justify-between transition-opacity duration-500 cursor-pointer bg-white ${
        stage === 'fade' ? 'opacity-0' : 'opacity-100'
      }`}
      onClick={skip}
    >
      <div className="pt-4 w-full flex justify-end pr-6">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            skip();
          }}
          className="win98-btn px-3 py-1 text-[11px]"
        >
          Skip
        </button>
      </div>

      <div className="flex flex-col items-center justify-center text-center px-6">
        <img
          src="/assets/aistudio/Windows_2000_logo_with_wordmark_31dcf322.png"
          alt="Microsoft Windows 2000"
          className="w-[340px] max-w-[82vw] h-auto object-contain select-none"
          draggable={false}
        />
        <div className="mt-3 text-[#295585] text-[12px] font-semibold tracking-wide">
          Web Edition &bull; Interactive Desktop Simulator
        </div>
      </div>

      <div className="w-full">
        <div className="flex justify-center pb-3 text-[#184478] text-[11px]">
          Starting up...
        </div>
        <div className="w-full h-4 win98-boot-strip border-t border-[#c0c0c0]" />
      </div>
    </div>
  );
};
