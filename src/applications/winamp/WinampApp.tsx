import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';

interface Track {
  id: string;
  title: string;
  artist: string;
  duration: number;
  kind: 'synth' | 'file';
  url?: string;
  bpm?: number;
  notes?: number[];
  wave?: OscillatorType;
}

const BUILTIN_TRACKS: Track[] = [
  {
    id: 'synth-1',
    title: "Winamp 98 Intro (Llama's Groove)",
    artist: 'DJ RetroWave',
    duration: 24,
    kind: 'synth',
    bpm: 128,
    wave: 'sawtooth',
    notes: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 493.88, 392.0, 349.23, 329.63, 293.66, 261.63],
  },
  {
    id: 'synth-2',
    title: 'Midnight Modem Chiptune',
    artist: 'PixelChip',
    duration: 30,
    kind: 'synth',
    bpm: 142,
    wave: 'square',
    notes: [329.63, 392.0, 440.0, 523.25, 493.88, 440.0, 392.0, 329.63, 293.66, 349.23, 440.0, 392.0, 329.63, 293.66, 261.63, 246.94],
  },
  {
    id: 'synth-3',
    title: 'Windows Clouds Ambient',
    artist: 'Redmond Synth',
    duration: 36,
    kind: 'synth',
    bpm: 84,
    wave: 'triangle',
    notes: [220.0, 261.63, 329.63, 392.0, 349.23, 293.66, 261.63, 246.94, 220.0, 293.66, 329.63, 440.0, 392.0, 329.63, 293.66, 220.0],
  },
  {
    id: 'synth-4',
    title: 'Arcade Pinball Fever',
    artist: 'Space Cadet',
    duration: 28,
    kind: 'synth',
    bpm: 156,
    wave: 'sawtooth',
    notes: [392.0, 523.25, 659.25, 587.33, 523.25, 440.0, 523.25, 392.0, 349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 493.88, 392.0],
  },
];

const EQ_BANDS = [
  { freq: 60, label: '60' },
  { freq: 230, label: '230' },
  { freq: 910, label: '910' },
  { freq: 3600, label: '3.6K' },
  { freq: 14000, label: '14K' },
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const WinampApp: React.FC<{ win: WindowInstance }> = () => {
  const [tracks, setTracks] = useState<Track[]>(BUILTIN_TRACKS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [volume, setVolume] = useState(0.75);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(true);
  const [showEq, setShowEq] = useState(true);
  const [showPlaylist, setShowPlaylist] = useState(true);
  const [eqGains, setEqGains] = useState<number[]>([2, 1, 0, 2, 3]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const mediaSrcConnectedRef = useRef(false);
  const synthTimerRef = useRef<number | null>(null);
  const synthStepRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const blobUrlsRef = useRef<string[]>([]);

  const currentTrack = tracks[currentIndex] || tracks[0];

  const ensureAudioGraph = () => {
    if (!ctxRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const filters = EQ_BANDS.map((band, i) => {
        const f = ctx.createBiquadFilter();
        f.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = band.freq;
        f.Q.value = 1.2;
        f.gain.value = eqGains[i] || 0;
        return f;
      });
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      const gain = ctx.createGain();
      gain.gain.value = volume;

      for (let i = 0; i < filters.length - 1; i++) {
        filters[i].connect(filters[i + 1]);
      }
      filters[filters.length - 1].connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);

      ctxRef.current = ctx;
      eqFiltersRef.current = filters;
      masterGainRef.current = gain;
      analyserRef.current = analyser;
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume();
    }
    if (audioRef.current && !mediaSrcConnectedRef.current && ctxRef.current && eqFiltersRef.current[0]) {
      try {
        const src = ctxRef.current.createMediaElementSource(audioRef.current);
        src.connect(eqFiltersRef.current[0]);
        mediaSrcConnectedRef.current = true;
      } catch {
        // Ignore if already attached
      }
    }
  };

  useEffect(() => {
    if (masterGainRef.current) masterGainRef.current.gain.value = volume;
    if (audioRef.current) audioRef.current.volume = 1;
  }, [volume]);

  useEffect(() => {
    eqFiltersRef.current.forEach((f, idx) => {
      f.gain.value = eqGains[idx] ?? 0;
    });
  }, [eqGains]);

  // Stop synth loop helper
  const stopSynth = () => {
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
  };

  // Start synth playback for built-in retro tracks
  useEffect(() => {
    stopSynth();
    if (!isPlaying || !currentTrack) return;

    if (currentTrack.kind === 'synth') {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      ensureAudioGraph();
      const ctx = ctxRef.current;
      const entryNode = eqFiltersRef.current[0];
      if (!ctx || !entryNode) return;

      const notes = currentTrack.notes || [261.63, 329.63, 392.0];
      const bpm = currentTrack.bpm || 120;
      const stepMs = Math.max(120, Math.round((60 / bpm) * 500));

      const playStep = () => {
        const now = ctx.currentTime;
        const freq = notes[synthStepRef.current % notes.length];
        synthStepRef.current += 1;

        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = currentTrack.wave || 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.16, now + 0.02);
        env.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 - 0.02);
        osc.connect(env);
        env.connect(entryNode);
        osc.start(now);
        osc.stop(now + stepMs / 1000);

        // Bass pulse on even beats
        if (synthStepRef.current % 2 === 1) {
          const bass = ctx.createOscillator();
          const bEnv = ctx.createGain();
          bass.type = 'triangle';
          bass.frequency.setValueAtTime(freq / 2, now);
          bEnv.gain.setValueAtTime(0.001, now);
          bEnv.gain.linearRampToValueAtTime(0.14, now + 0.015);
          bEnv.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 1.4);
          bass.connect(bEnv);
          bEnv.connect(entryNode);
          bass.start(now);
          bass.stop(now + stepMs / 1000 * 1.5);
        }
      };

      playStep();
      synthTimerRef.current = window.setInterval(playStep, stepMs);
    } else if (currentTrack.kind === 'file' && currentTrack.url && audioRef.current) {
      ensureAudioGraph();
      if (audioRef.current.src !== currentTrack.url) {
        audioRef.current.src = currentTrack.url;
      }
      void audioRef.current.play().catch(() => setIsPlaying(false));
    }

    return stopSynth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentTrack?.id]);

  // Track elapsed timer for synth tracks
  useEffect(() => {
    if (!isPlaying || currentTrack?.kind !== 'synth') return;
    const t = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.25 >= currentTrack.duration) {
          handleNext();
          return 0;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentTrack?.id, shuffle, repeat, tracks.length]);

  // Live green phosphor spectrum visualizer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070b08';
      ctx.fillRect(0, 0, w, h);

      const bars = 20;
      const barW = Math.floor(w / bars) - 1;
      const analyser = analyserRef.current;
      let data: Uint8Array | null = null;
      if (analyser && isPlaying) {
        data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data as Uint8Array<ArrayBuffer>);
      }

      for (let i = 0; i < bars; i++) {
        const rawVal = data
          ? data[i % data.length] / 255
          : isPlaying
            ? 0.25 + 0.6 * Math.abs(Math.sin(Date.now() * 0.008 + i * 0.6))
            : 0.06;
        const barH = Math.max(2, Math.round(rawVal * (h - 2)));
        const segs = Math.ceil(barH / 3);
        for (let s = 0; s < segs; s++) {
          const y = h - 2 - s * 3;
          ctx.fillStyle = s > 7 ? '#ff3333' : s > 4 ? '#facc15' : '#22c55e';
          ctx.fillRect(i * (barW + 1) + 1, y, barW, 2);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      stopSynth();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handlePlay = () => {
    ensureAudioGraph();
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
    stopSynth();
    audioRef.current?.pause();
  };

  const handleStop = () => {
    setIsPlaying(false);
    stopSynth();
    synthStepRef.current = 0;
    setElapsed(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const handleNext = () => {
    setElapsed(0);
    synthStepRef.current = 0;
    if (shuffle && tracks.length > 1) {
      let next = currentIndex;
      while (next === currentIndex) next = Math.floor(Math.random() * tracks.length);
      setCurrentIndex(next);
      return;
    }
    if (currentIndex + 1 < tracks.length) {
      setCurrentIndex(currentIndex + 1);
    } else if (repeat) {
      setCurrentIndex(0);
    } else {
      handleStop();
    }
  };

  const handlePrev = () => {
    setElapsed(0);
    synthStepRef.current = 0;
    setCurrentIndex((currentIndex - 1 + tracks.length) % tracks.length);
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added: Track[] = files.map((file) => {
      const url = URL.createObjectURL(file);
      blobUrlsRef.current.push(url);
      return {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Local Audio File',
        duration: 180,
        kind: 'file',
        url,
      };
    });
    setTracks((prev) => {
      const next = [...prev, ...added];
      setCurrentIndex(prev.length);
      return next;
    });
    setElapsed(0);
    setIsPlaying(true);
    e.target.value = '';
  };

  const removeTrack = (id: string) => {
    setTracks((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.findIndex((t) => t.id === id);
      const next = prev.filter((t) => t.id !== id);
      if (idx === currentIndex) {
        setCurrentIndex(0);
        setElapsed(0);
      } else if (idx < currentIndex) {
        setCurrentIndex((c) => Math.max(0, c - 1));
      }
      return next;
    });
  };

  const totalDur = Math.max(1, currentTrack?.duration || 1);

  return (
    <div className="flex-1 flex flex-col bg-[#1f2127] text-[#dce2eb] font-mono select-none min-h-0 p-1.5 gap-1.5 overflow-auto">
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current && currentTrack?.kind === 'file') {
            setElapsed(audioRef.current.currentTime);
            const dur = audioRef.current.duration;
            if (Number.isFinite(dur) && dur > 0 && Math.abs(currentTrack.duration - dur) > 1) {
              setTracks((prev) =>
                prev.map((t) => (t.id === currentTrack.id ? { ...t, duration: dur } : t))
              );
            }
          }
        }}
        onEnded={handleNext}
      />

      {/* Main Winamp Deck */}
      <div className="bg-gradient-to-b from-[#3b3f4a] to-[#23262e] border-2 border-t-[#5c6170] border-l-[#5c6170] border-r-[#111318] border-b-[#111318] p-2 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-[9px] text-[#cfd6e2] tracking-widest border-b border-[#111318] pb-0.5">
          <span className="font-bold text-[#ffd426]">⚡ WINAMP 2.95</span>
          <span>STEREO · 128 KBPS · 44 KHZ</span>
        </div>

        <div className="flex gap-2 items-stretch">
          {/* LCD Time + Spectrum */}
          <div className="w-[104px] bg-[#070b08] border border-t-[#111] border-l-[#111] border-r-[#555] border-b-[#555] p-1 flex flex-col justify-between shrink-0">
            <div className="flex items-center justify-between text-[13px] font-bold text-[#22c55e] leading-none">
              <span className="text-[9px] text-[#ffd426]">{isPlaying ? '▶' : '■'}</span>
              <span>{formatTime(elapsed)}</span>
            </div>
            <canvas ref={canvasRef} width={96} height={32} className="w-full h-[32px] mt-1" />
          </div>

          {/* LCD Title + Sliders */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
            <div className="bg-[#070b08] border border-t-[#111] border-l-[#111] border-r-[#555] border-b-[#555] px-1.5 py-1 overflow-hidden">
              <div className="text-[10.5px] text-[#4ade80] truncate font-bold">
                {currentIndex + 1}. {currentTrack?.title} — {currentTrack?.artist}
              </div>
              <div className="text-[9px] text-[#86efac]/75 flex justify-between mt-0.5">
                <span>{currentTrack?.kind === 'synth' ? 'RETRO SYNTH' : 'AUDIO FILE'}</span>
                <span>{formatTime(totalDur)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[9px]">
              <span className="text-[#9ca3af] w-7">VOL</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 h-2 accent-[#22c55e]"
              />
              <span className="w-7 text-right text-[#4ade80]">{Math.round(volume * 100)}%</span>
            </div>
          </div>
        </div>

        {/* Seek Bar */}
        <input
          type="range"
          min={0}
          max={totalDur}
          step={0.1}
          value={Math.min(elapsed, totalDur)}
          onChange={(e) => {
            const v = Number(e.target.value);
            setElapsed(v);
            if (currentTrack?.kind === 'file' && audioRef.current) {
              audioRef.current.currentTime = v;
            }
          }}
          className="w-full h-2 accent-[#ffd426]"
        />

        {/* Transport Buttons */}
        <div className="flex items-center gap-1 flex-wrap">
          <button type="button" onClick={handlePrev} className="win98-btn px-2 py-0.5 text-[10px] text-black" title="Previous">
            ⏮
          </button>
          <button type="button" onClick={handlePlay} className="win98-btn px-2.5 py-0.5 text-[10px] font-bold text-black" title="Play">
            ▶
          </button>
          <button type="button" onClick={handlePause} className="win98-btn px-2 py-0.5 text-[10px] text-black" title="Pause">
            ⏸
          </button>
          <button type="button" onClick={handleStop} className="win98-btn px-2 py-0.5 text-[10px] text-black" title="Stop">
            ■
          </button>
          <button type="button" onClick={handleNext} className="win98-btn px-2 py-0.5 text-[10px] text-black" title="Next">
            ⏭
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="win98-btn px-2 py-0.5 text-[10px] text-black"
            title="Load local MP3 / WAV / OGG audio files"
          >
            ⏏ Load
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={handleFilesSelected}
          />
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => setShuffle((s) => !s)}
            className={`px-1.5 py-0.5 text-[9.5px] border ${shuffle ? 'bg-[#22c55e] text-black border-white font-bold' : 'bg-[#2b2e37] text-[#aaa] border-[#555]'}`}
          >
            SHF
          </button>
          <button
            type="button"
            onClick={() => setRepeat((r) => !r)}
            className={`px-1.5 py-0.5 text-[9.5px] border ${repeat ? 'bg-[#22c55e] text-black border-white font-bold' : 'bg-[#2b2e37] text-[#aaa] border-[#555]'}`}
          >
            REP
          </button>
          <button
            type="button"
            onClick={() => setShowEq((v) => !v)}
            className={`px-1.5 py-0.5 text-[9.5px] border ${showEq ? 'bg-[#ffd426] text-black border-white font-bold' : 'bg-[#2b2e37] text-[#aaa] border-[#555]'}`}
          >
            EQ
          </button>
          <button
            type="button"
            onClick={() => setShowPlaylist((v) => !v)}
            className={`px-1.5 py-0.5 text-[9.5px] border ${showPlaylist ? 'bg-[#ffd426] text-black border-white font-bold' : 'bg-[#2b2e37] text-[#aaa] border-[#555]'}`}
          >
            PL
          </button>
        </div>
      </div>

      {/* Equalizer Panel */}
      {showEq && (
        <div className="bg-[#23262e] border-2 border-t-[#5c6170] border-l-[#5c6170] border-r-[#111318] border-b-[#111318] p-2 shrink-0">
          <div className="flex items-center justify-between text-[9px] text-[#ffd426] mb-1.5">
            <span>WINAMP EQUALIZER (5-BAND)</span>
            <button
              type="button"
              className="text-[9px] text-[#4ade80] underline"
              onClick={() => setEqGains([0, 0, 0, 0, 0])}
            >
              FLAT
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2 text-center">
            {EQ_BANDS.map((b, i) => (
              <div key={b.label} className="flex flex-col items-center gap-1">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={eqGains[i]}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setEqGains((prev) => prev.map((g, idx) => (idx === i ? val : g)));
                  }}
                  className="w-full accent-[#22c55e] h-2"
                />
                <span className="text-[8.5px] text-[#cbd5e1]">{b.label}Hz</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Playlist Panel */}
      {showPlaylist && (
        <div className="flex-1 min-h-[120px] flex flex-col bg-[#0b100d] border-2 border-t-[#111] border-l-[#111] border-r-[#5c6170] border-b-[#5c6170] p-1.5">
          <div className="flex items-center justify-between text-[9px] text-[#ffd426] border-b border-[#1f3b26] pb-1 mb-1">
            <span>PLAYLIST EDITOR ({tracks.length})</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[#4ade80] underline"
            >
              + Add MP3/WAV
            </button>
          </div>
          <div className="flex-1 overflow-auto space-y-0.5">
            {tracks.map((t, idx) => {
              const active = idx === currentIndex;
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    setCurrentIndex(idx);
                    setElapsed(0);
                    synthStepRef.current = 0;
                    ensureAudioGraph();
                    setIsPlaying(true);
                  }}
                  className={`flex items-center justify-between px-1.5 py-1 text-[10px] cursor-default ${
                    active ? 'bg-[#166534] text-white font-bold' : 'text-[#4ade80] hover:bg-[#14261a]'
                  }`}
                >
                  <span className="truncate flex-1">
                    {idx + 1}. {t.title}
                  </span>
                  <span className="text-[9px] opacity-80 mx-2 shrink-0">{formatTime(t.duration)}</span>
                  {tracks.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTrack(t.id);
                      }}
                      className="text-[10px] px-1 hover:text-[#ff6b6b]"
                      title="Remove track"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default WinampApp;
