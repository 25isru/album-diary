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
  // All of that is for calls. An iPhone takes someone who talks on without a pause for noise, and turns them down.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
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

/** The sound itself, to measure and to play. */
const decode = async (clip: Clip) => new OfflineAudioContext(1, 1, 48_000).decodeAudioData(await clip.blob.arrayBuffer());
/** How loud someone talks in there, between `from` and `to` (0–1 of it). Pauses don't count, nor does a single bang. */
function loudness(b: AudioBuffer, from = 0, to = 1): number {
  const x = b.getChannelData(0);
  const n = Math.round(b.sampleRate / 20);
  const each: number[] = [];
  for (let i = Math.floor(x.length * from); i + n <= x.length * to; i += n) {
    let sum = 0;
    for (let j = i; j < i + n; j++) sum += x[j] * x[j];
    each.push(Math.sqrt(sum / n));
  }
  each.sort((a, c) => a - c);
  const high = each[Math.floor(each.length * 0.9)] ?? 0;
  const talk = each.filter((x) => x > high * 0.15);
  return talk[Math.floor(talk.length * 0.6)] ?? 0;
}
/** Whether it stays as loud: its first and its last third. */
export async function thirds(clip: Clip): Promise<[number, number]> {
  const b = await decode(clip);
  return [loudness(b, 0, 1 / 3), loudness(b, 2 / 3)];
}

/** As loud as everyone is played, however far from the phone they were. */
const TALK = 0.15;
/** What gets too loud with that is bent down instead of cut off. */
const LID = Float32Array.from({ length: 1025 }, (_, i) => {
  const x = i / 512 - 1;
  const far = Math.abs(x) - 0.7;
  return far <= 0 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh(far / 0.3));
});

/** Hearing it back. */
export function useClip(clip: Clip | null) {
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const sound = useRef<{ ear: AudioContext; stop: () => void } | null>(null);
  const from = useRef(0);
  const quiet = useCallback(() => {
    sound.current?.stop();
    void sound.current?.ear.close();
    sound.current = null;
    setOn(false);
  }, []);
  useEffect(() => () => {
    quiet();
    from.current = 0;
    setAt(0);
  }, [clip, quiet]);

  const toggle = async () => {
    if (!clip) return;
    if (sound.current) return quiet();
    stopPreview();
    session('playback');
    // Made while the finger is on it, or an iPhone keeps it silent.
    const ear = new AudioContext();
    const mine = { ear, stop: () => {} };
    sound.current = mine;
    setOn(true);
    try {
      const [b] = await Promise.all([decode(clip), ear.resume()]);
      if (sound.current !== mine) return;
      const src = new AudioBufferSourceNode(ear, { buffer: b });
      const up = new GainNode(ear, { gain: Math.min(10, TALK / Math.max(0.005, loudness(b))) });
      src.connect(up).connect(new WaveShaperNode(ear, { curve: LID })).connect(ear.destination);
      const t0 = ear.currentTime - from.current;
      let raf = 0;
      const tick = () => {
        from.current = Math.min(b.duration, ear.currentTime - t0);
        setAt(from.current);
        raf = requestAnimationFrame(tick);
      };
      src.onended = () => {
        if (sound.current !== mine) return;
        quiet();
        from.current = 0;
        setAt(0);
      };
      mine.stop = () => {
        cancelAnimationFrame(raf);
        src.onended = null;
        src.stop();
      };
      src.start(0, from.current);
      tick();
    } catch (e) {
      used('mic', { no: `play ${(e as Error).name}`, says: String((e as Error).message).slice(0, 120) });
      if (sound.current === mine) quiet();
    }
  };
  return { on, at, toggle };
}
