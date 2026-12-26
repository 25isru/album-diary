import { useCallback, useEffect, useRef, useState } from 'react';
import { stopPreview } from './player';
import { used } from './usage';

// Saying something: hold the button and talk, fifteen seconds at most, let go to keep it.

export const LONGEST = 15;
export interface Clip {
  blob: Blob;
  secs: number;
  /** How loud it was, 0–1, twenty times a second. */
  levels: number[];
  /** Seconds between pressing and the first sound that was kept. */
  wait: number;
}

/** What both phones and computers can play comes first. */
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
const EVERY = 50;
type Session = { type: string };
/** An iPhone plays what comes after a recording through the earpiece, unless it's told what the sound is for. */
const session = (type: string) => {
  const s = (navigator as { audioSession?: Session }).audioSession;
  if (s) s.type = type;
};

interface Take {
  levels: number[];
  secs: () => number;
  stop: () => Promise<Clip | null>;
}

async function record(pressed: number): Promise<Take> {
  session('play-and-record');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const off = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 });
    const parts: Blob[] = [];
    rec.addEventListener('dataavailable', (e) => e.data.size && parts.push(e.data));
    const began = new Promise<void>((ok, no) => {
      rec.addEventListener('start', () => ok(), { once: true });
      rec.addEventListener('error', (e) => no((e as Event & { error?: Error }).error ?? new Error('recorder')), { once: true });
    });
    rec.start();
    await began;
    const t0 = performance.now();

    const ear = new AudioContext();
    void ear.resume();
    const meter = ear.createAnalyser();
    meter.fftSize = 1024;
    ear.createMediaStreamSource(stream).connect(meter);
    const wave = new Float32Array(meter.fftSize);
    const levels: number[] = [];
    const look = window.setInterval(() => {
      meter.getFloatTimeDomainData(wave);
      const loud = Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length);
      // A timer can come late. Every moment still gets its own.
      const n = Math.floor((performance.now() - t0) / EVERY);
      while (levels.length < n) levels.push(Math.min(1, Math.sqrt(loud * 5)));
    }, EVERY);

    let ended: Promise<Clip | null> | null = null;
    const secs = () => Math.min(LONGEST, (performance.now() - t0) / 1000);
    return {
      levels, secs,
      stop: () => (ended ??= new Promise((ok) => {
        const s = secs();
        window.clearInterval(look);
        rec.addEventListener('stop', () => {
          off();
          void ear.close();
          session('playback');
          const blob = new Blob(parts, { type: rec.mimeType || mimeType || '' });
          // Only touched: nothing to keep.
          ok(s < 0.4 || !blob.size ? null : { blob, secs: s, levels, wait: (t0 - pressed) / 1000 });
        }, { once: true });
        rec.stop();
      }))
    };
  } catch (e) {
    off();
    throw e;
  }
}

/** `asking`: the button is down, but the microphone isn't on yet. The first time that's when the phone asks. */
export type Talk = 'idle' | 'asking' | 'on';
/** Why there's no sound, in the browser's words. */
export type No = 'NotAllowedError' | 'NotFoundError' | 'other';

export function useVoice(onClip: (c: Clip) => void) {
  const [talk, setTalk] = useState<Talk>('idle');
  const [no, setNo] = useState<No | null>(null);
  const [at, setAt] = useState(0);
  const take = useRef<Take | null>(null);
  const held = useRef(false);
  const keep = useRef(onClip);
  keep.current = onClip;

  const end = useCallback(async () => {
    held.current = false;
    const t = take.current;
    if (!t) return;
    take.current = null;
    setTalk('idle');
    const clip = await t.stop();
    if (clip) keep.current(clip);
  }, []);

  const begin = useCallback(async () => {
    if (held.current || take.current) return;
    held.current = true;
    stopPreview();
    setNo(null);
    setAt(0);
    setTalk('asking');
    try {
      const t = await record(performance.now());
      // Let go meanwhile, to answer the phone's question.
      if (!held.current) {
        await t.stop();
        return setTalk('idle');
      }
      take.current = t;
      setTalk('on');
    } catch (e) {
      held.current = false;
      const name = (e as Error).name;
      used('mic', { no: name, says: String((e as Error).message).slice(0, 120) });
      setNo(name === 'NotAllowedError' || name === 'NotFoundError' ? name : 'other');
      setTalk('idle');
    }
  }, []);

  // The clock. Time's up lets go by itself.
  useEffect(() => {
    if (talk !== 'on') return;
    let raf = 0;
    const tick = () => {
      const s = take.current?.secs() ?? 0;
      setAt(s);
      if (s >= LONGEST) return void end();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [talk, end]);

  // Leaving in the middle of it leaves the microphone off.
  useEffect(() => {
    const away = () => document.hidden && void end();
    document.addEventListener('visibilitychange', away);
    return () => {
      document.removeEventListener('visibilitychange', away);
      held.current = false;
      void take.current?.stop();
      take.current = null;
    };
  }, [end]);

  return { talk, no, at, levels: take.current?.levels ?? [], begin, end };
}

/** Hearing it back. */
export function useClip(clip: Clip | null) {
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!clip) return;
    const url = URL.createObjectURL(clip.blob);
    const a = new Audio(url);
    audio.current = a;
    let raf = 0;
    const tick = () => {
      setAt(a.currentTime);
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      setOn(false);
    };
    a.addEventListener('playing', () => {
      setOn(true);
      cancelAnimationFrame(raf);
      tick();
    });
    a.addEventListener('pause', stop);
    a.addEventListener('ended', () => {
      stop();
      setAt(0);
    });
    return () => {
      a.pause();
      stop();
      setAt(0);
      URL.revokeObjectURL(url);
      audio.current = null;
    };
  }, [clip]);
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (!a.paused) return a.pause();
    stopPreview();
    session('playback');
    a.play().catch((e: Error) => used('mic', { no: `play ${e.name}`, says: e.message.slice(0, 120) }));
  };
  return { on, at, toggle };
}
