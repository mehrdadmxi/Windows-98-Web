import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';

interface Track {
  id: string;
  title: string;
  duration: number;
  type: 'synth' | 'file';
  url?: string;
  tempoMs?: number;
  melody?: number[];
  bass?: number[];
}

const PLAYLIST_KEY = 'win98_wmp_playlist_v1';

const DEFAULT_TRACKS: Track[] = [
  {
    id: 't1',
    title: 'Passport to Canyon (Multi-Track MIDI)',
    duration: 32,
    type: 'synth',
    tempoMs: 260,
    melody: [329.6, 392.0, 440.0, 523.3, 493.9, 440.0, 392.0, 329.6, 293.7, 329.6, 392.0, 440.0, 392.0, 329.6, 261.6, 293.7],
    bass: [130.8, 130.8, 146.8, 146.8, 164.8, 164.8, 130.8, 130.8],
  },
  {
    id: 't2',
    title: 'Midnight Synthwave 98',
    duration: 28,
    type: 'synth',
    tempoMs: 240,
    melody: [220, 261.6, 329.6, 440, 392, 329.6, 261.6, 246.9, 220, 293.7, 349.2, 440, 523.3, 440, 349.2, 329.6],
    bass: [110, 110, 130.8, 130.8, 87.3, 87.3, 98, 98],
  },
  {
    id: 't3',
    title: 'Starfield Arcade Theme',
    duration: 24,
    type: 'synth',
    tempoMs: 190,
    melody: [523.3, 659.3, 784.0, 659.3, 587.3, 784.0, 880.0, 784.0, 523.3, 659.3, 784.0, 1046.5, 880.0, 784.0, 659.3, 587.3],
    bass: [130.8, 196.0, 146.8, 220.0, 164.8, 246.9, 130.8, 196.0],
  },
  {
    id: 't4',
    title: 'Morning Horizon Chime',
    duration: 20,
    type: 'synth',
    tempoMs: 360,
    melody: [349.2, 440, 523.3, 659.3, 523.3, 440, 392, 493.9, 587.3, 523.3],
    bass: [174.6, 130.8, 196.0, 130.8],
  },
];

function loadSavedTracks(): Track[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(PLAYLIST_KEY));
    if (!raw) return DEFAULT_TRACKS;
    const saved = JSON.parse(raw) as Track[];
    const synths = saved.filter((t) => t.type === 'synth');
    return synths.length > 0 ? synths : DEFAULT_TRACKS;
  } catch {
    return DEFAULT_TRACKS;
  }
}

export const MediaPlayerApp: React.FC<{ win: WindowInstance }> = () => {
  const [tracks, setTracks] = useState<Track[]>(loadSavedTracks);
  const [trackIdx, setTrackIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState(true);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stepRef = useRef(0);

  const track = tracks[trackIdx] ?? tracks[0];

  useEffect(() => {
    const persistable = tracks.filter((t) => t.type === 'synth');
    try {
      localStorage.setItem(getProfileStorageKey(PLAYLIST_KEY), JSON.stringify(persistable));
    } catch {}
  }, [tracks]);

  useEffect(() => {
    if (!playing) {
      audioRef.current?.pause();
      return;
    }

    if (track.type === 'file' && track.url && audioRef.current) {
      audioRef.current.src = track.url;
      audioRef.current.volume = volume;
      audioRef.current.play().catch(() => {});
      return;
    }

    const tempo = track.tempoMs || 260;
    const timer = window.setInterval(() => {
      setProgress((p) => {
        if (p + tempo / 1000 >= track.duration) {
          if (repeat) return 0;
          setTrackIdx((i) => (i + 1) % tracks.length);
          return 0;
        }
        return p + tempo / 1000;
      });
      const ctx = soundEngine.getAudioContext();
      if (!ctx) return;
      const idx = stepRef.current++;
      if (track.melody?.length) {
        const freq = track.melody[idx % track.melody.length];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        g.gain.setValueAtTime(0.001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(volume * 0.14, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + tempo / 1000);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + tempo / 1000 + 0.02);
      }
      if (track.bass?.length && idx % 2 === 0) {
        const bf = track.bass[Math.floor(idx / 2) % track.bass.length];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bf, ctx.currentTime);
        g.gain.setValueAtTime(0.001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(volume * 0.06, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (tempo * 1.9) / 1000);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + (tempo * 2) / 1000);
      }
    }, tempo);

    return () => clearInterval(timer);
  }, [playing, track, volume, repeat, tracks.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let phase = 0;
    const draw = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const bars = 28;
      const bw = canvas.width / bars;
      phase += playing ? 0.18 : 0.02;
      for (let i = 0; i < bars; i++) {
        const h = playing
          ? (Math.sin(phase + i * 0.55) * 0.45 + 0.55) * (canvas.height - 24) * (0.45 + 0.55 * Math.cos(phase * 0.65 + i))
          : 4;
        const grad = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - h);
        grad.addColorStop(0, '#00aa00');
        grad.addColorStop(0.55, '#aaff00');
        grad.addColorStop(1, '#ff3300');
        ctx.fillStyle = grad;
        ctx.fillRect(i * bw + 2, canvas.height - h, bw - 4, h);
      }
      ctx.fillStyle = '#00ff00';
      ctx.font = '11px monospace';
      ctx.fillText(playing ? `PLAYING: ${track.title}` : `STOPPED: ${track.title}`, 8, 16);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [playing, track]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const next: Track = { id: `u-${Date.now()}`, title: file.name, duration: 180, type: 'file', url };
    setTracks((t) => [...t, next]);
    setTrackIdx(tracks.length);
    setPlaying(true);
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] p-1.5 gap-1.5 min-h-0">
      <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={handleUpload} />
      <audio
        ref={audioRef}
        onEnded={() => {
          if (repeat) {
            if (audioRef.current) {
              audioRef.current.currentTime = 0;
              audioRef.current.play().catch(() => {});
            }
          } else {
            setTrackIdx((i) => (i + 1) % tracks.length);
          }
        }}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
      />

      <div className="win98-sunken bg-black p-1 flex-1 min-h-[120px] flex items-center justify-center">
        <canvas ref={canvasRef} width={380} height={130} className="w-full h-full block" />
      </div>

      <div className="flex items-center gap-2 px-1">
        <input
          type="range"
          min={0}
          max={track.duration}
          step={0.5}
          value={progress}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            setProgress(v);
            if (audioRef.current && track.type === 'file') audioRef.current.currentTime = v;
          }}
          className="win98-slider flex-1"
        />
        <span className="text-[11px] font-mono tabular-nums w-[46px] text-right">
          {Math.floor(progress / 60)}:{String(Math.floor(progress % 60)).padStart(2, '0')}
        </span>
      </div>

      <div className="flex items-center gap-1 flex-wrap">
        <button type="button" className="win98-btn px-2.5 py-1 font-bold" onClick={() => setPlaying(!playing)}>
          {playing ? '❚❚ Pause' : '▶ Play'}
        </button>
        <button
          type="button"
          className="win98-btn px-2.5 py-1"
          onClick={() => {
            setPlaying(false);
            setProgress(0);
            stepRef.current = 0;
            if (audioRef.current) audioRef.current.currentTime = 0;
          }}
        >
          ■ Stop
        </button>
        <button type="button" className="win98-btn px-2 py-1" onClick={() => { setTrackIdx((i) => (i - 1 + tracks.length) % tracks.length); setProgress(0); }}>|◀</button>
        <button type="button" className="win98-btn px-2 py-1" onClick={() => { setTrackIdx((i) => (i + 1) % tracks.length); setProgress(0); }}>▶|</button>
        <button type="button" className={`px-2 py-1 ${repeat ? 'win98-btn-pressed' : 'win98-btn'}`} onClick={() => setRepeat(!repeat)}>Loop</button>
        <button type="button" className="win98-btn px-2 py-1" onClick={() => fileRef.current?.click()}>Open...</button>
        <div className="flex items-center gap-1 ml-auto">
          <span className="text-[10px]">Vol</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setVolume(v);
              if (audioRef.current) audioRef.current.volume = v;
            }}
            className="win98-slider w-[60px]"
          />
        </div>
      </div>

      <div className="win98-sunken bg-white h-[104px] overflow-auto p-1">
        {tracks.map((t, i) => (
          <div key={t.id} className="flex items-center">
            <button
              type="button"
              onClick={() => {
                setTrackIdx(i);
                setProgress(0);
                stepRef.current = 0;
                setPlaying(true);
              }}
              className={`flex-1 text-left px-1.5 py-[2px] flex justify-between ${
                i === trackIdx ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
              }`}
            >
              <span className="truncate">{t.title}</span>
              <span className="text-[10px] tabular-nums ml-2">{t.type === 'synth' ? `${t.duration}s` : 'Audio'}</span>
            </button>
            {tracks.length > 1 && (
              <button
                type="button"
                title="Remove from playlist"
                className="px-1 text-[10px] text-[#800000]"
                onClick={() => setTracks((prev) => prev.filter((_, idx) => idx !== i))}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MediaPlayerApp;
