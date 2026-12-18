import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { vfs } from '../../filesystem/vfs';

export const SoundRecorderApp: React.FC<{ win: WindowInstance }> = () => {
  const showMessage = useOSStore((s) => s.showMessage);
  const openDialog = useOSStore((s) => s.openDialog);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);

  const [status, setStatus] = useState<'idle' | 'recording' | 'playing'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Real-time Web Audio oscilloscope renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const buffer = new Uint8Array(512);

    const draw = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle center reference line
      ctx.strokeStyle = '#003300';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 1.5;
      ctx.beginPath();

      const analyser = analyserRef.current;
      if (analyser && (status === 'recording' || status === 'playing')) {
        analyser.getByteTimeDomainData(buffer);
        const slice = canvas.width / buffer.length;
        for (let i = 0; i < buffer.length; i++) {
          const v = buffer[i] / 128.0;
          const y = (v * canvas.height) / 2;
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
      } else {
        ctx.moveTo(0, canvas.height / 2);
        ctx.lineTo(canvas.width, canvas.height / 2);
      }
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [status]);

  // Cleanup object URLs & mic stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach((tr) => tr.stop());
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (status === 'recording') {
      const timer = setInterval(() => setSeconds((s) => +(s + 0.1).toFixed(1)), 100);
      return () => clearInterval(timer);
    }
    if (status === 'playing') {
      const timer = setInterval(() => {
        if (audioRef.current) setSeconds(audioRef.current.currentTime);
      }, 100);
      return () => clearInterval(timer);
    }
  }, [status]);

  const ensureAudioContext = () => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = ensureAudioContext();
      const micSource = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      micSource.connect(analyser);
      analyserRef.current = analyser;

      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;
      const startedAt = performance.now();
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        setDuration(+((performance.now() - startedAt) / 1000).toFixed(2));
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
        micSource.disconnect();
      };
      mr.start();
      setSeconds(0);
      setDuration(0);
      setStatus('recording');
    } catch {
      showMessage({
        title: 'Sound Recorder',
        message: 'Microphone permission was denied or no microphone is available in this browser.',
        severity: 'warning',
      });
    }
  };

  const stop = () => {
    if (status === 'recording' && recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setStatus('idle');
  };

  const play = async () => {
    if (!audioUrl || !audioRef.current) return;
    const el = audioRef.current;
    if (el.src !== audioUrl) el.src = audioUrl;

    try {
      const audioCtx = ensureAudioContext();
      if (!mediaSourceRef.current) {
        mediaSourceRef.current = audioCtx.createMediaElementSource(el);
      }
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      mediaSourceRef.current.disconnect();
      mediaSourceRef.current.connect(analyser);
      analyser.connect(audioCtx.destination);
      analyserRef.current = analyser;
    } catch {}

    try {
      await el.play();
      setStatus('playing');
    } catch {
      setStatus('idle');
    }
  };

  const saveToVfs = () => {
    if (!audioBlob) return;
    openDialog({
      type: 'file-save',
      title: 'Save Sound to Virtual Drive',
      data: { defaultName: 'Recording.webm' },
      onResolve: (res) => {
        const { parentId, fileName } = res as { parentId: string; fileName: string };
        const reader = new FileReader();
        reader.onload = async () => {
          await vfs.createFile(parentId, fileName, String(reader.result || ''), audioBlob.type || 'audio/webm', 'media-player', 'sound-recorder');
          bumpVfsVersion();
          showMessage({ title: 'Sound Recorder', message: `Saved "${fileName}" to virtual drive.`, severity: 'info' });
        };
        reader.readAsDataURL(audioBlob);
      },
    });
  };

  const progress = duration > 0 ? Math.min(100, (seconds / duration) * 100) : status === 'recording' ? (seconds % 10) * 10 : 0;

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] p-2.5 gap-2 select-none">
      <audio ref={audioRef} onEnded={() => setStatus('idle')} />
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
        <span>Position: {seconds.toFixed(2)} sec.</span>
        <span>Length: {duration.toFixed(2)} sec.</span>
      </div>
      <div className="win98-sunken bg-black p-1">
        <canvas ref={canvasRef} width={300} height={58} className="w-full h-[58px] block" />
      </div>
      <div className="win98-sunken-thin h-[8px] bg-white overflow-hidden">
        <div className="h-full bg-[var(--win-select)]" style={{ width: `${progress}%` }} />
      </div>
      <div className="grid grid-cols-6 gap-1">
        <button
          type="button"
          className="win98-btn py-1"
          onClick={() => {
            setSeconds(0);
            if (audioRef.current) audioRef.current.currentTime = 0;
          }}
          title="Seek to Start"
        >
          |◀
        </button>
        <button type="button" className="win98-btn py-1" onClick={play} disabled={!audioUrl || status === 'recording'} title="Play">
          ▶
        </button>
        <button type="button" className="win98-btn py-1" onClick={stop} title="Stop">
          ■
        </button>
        <button
          type="button"
          className={`py-1 font-bold text-[#cc0000] ${status === 'recording' ? 'win98-btn-pressed' : 'win98-btn'}`}
          onClick={status === 'recording' ? stop : startRec}
          title={status === 'recording' ? 'Stop Recording' : 'Record'}
        >
          ●
        </button>
        <button type="button" className="win98-btn py-1 text-[10px]" onClick={saveToVfs} disabled={!audioBlob} title="Save to Virtual Drive">
          VFS
        </button>
        <a
          href={audioUrl || '#'}
          download="recording.webm"
          className={`win98-btn py-1 text-center leading-tight text-[10px] ${!audioUrl ? 'pointer-events-none opacity-50' : ''}`}
          title="Download Recording"
        >
          Save
        </a>
      </div>
      <div className="text-[10px] text-[#404040] capitalize">
        Status: {status} — live Web Audio waveform from your microphone &amp; playback.
      </div>
    </div>
  );
};

export default SoundRecorderApp;
