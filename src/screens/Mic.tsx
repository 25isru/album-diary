import { useState } from 'react';
import { useSize } from '../data/media';
import { AMBER } from '../data/tone';
import { used } from '../data/usage';
import { LONGEST, thirds, useVoice, type Clip } from '../data/voice';
import { back } from '../router';
import { BackBar, Page } from '../components/Page';
import { clockOf, Spoken, Wave } from '../components/Voice';

const WHY = { NotAllowedError: 'The microphone is off for Rotation', NotFoundError: 'No microphone here', other: 'The microphone didn’t start' };

/** Whether talking works on this device, before the log popup counts on it. Nothing said here is kept or sent. */
export function Mic() {
  const { w: page, bp } = useSize();
  const [clip, setClip] = useState<Clip | null>(null);
  const v = useVoice(async (c) => {
    setClip(c);
    const [first, last] = await thirds(c).catch(() => [0, 0]);
    used('mic', { type: c.blob.type, kb: Math.round(c.blob.size / 1024), s: Math.round(c.secs * 10) / 10, wait: Math.round(c.wait * 100) / 100, first: Number(first.toFixed(3)), last: Number(last.toFixed(3)) });
  });
  const w = Math.min(640, page) - (bp === 'phone' ? 32 : 56);
  const on = v.talk === 'on';
  const t = on ? v.at : clip?.secs ?? 0;
  const hold = (
    <button type="button" className={`mainbar hold${v.talk === 'idle' ? '' : ' held'}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        void v.begin();
      }}
      onPointerUp={v.end} onPointerCancel={v.end} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => e.key === ' ' && !e.repeat && void v.begin()} onKeyUp={(e) => e.key === ' ' && void v.end()}>
      {on ? 'Let go to keep it' : 'Hold to talk'}
    </button>
  );
  return (
    <Page noTabs color={AMBER} bar={<BackBar title="Microphone" onBack={() => back('/settings')} />} foot={hold}>
      <section className="mic" style={{ width: w }}>
        <p className="title mic-t" style={{ fontSize: Math.round(w * 0.42), lineHeight: 1 }}>{clockOf(t)}</p>
        {clip && !on ? <Spoken clip={clip} w={w} /> : <Wave levels={v.levels} full={LONGEST} at={v.at} w={w} h={104} />}
        {v.no ? <p>{WHY[v.no]}</p> : clip && !on && <p>{clip.blob.type.split(';')[0]}, {Math.round(clip.blob.size / 1024)} KB, on after {clip.wait.toFixed(1)} s</p>}
      </section>
    </Page>
  );
}
