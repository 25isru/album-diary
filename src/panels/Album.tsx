import { album, knownAlbum } from '../data/albums';
import { toggleLater } from '../data/actions';
import { openTalk } from '../data/draft';
import { useSaw } from '../data/front';
import { yearAndGenres } from '../data/genres';
import { usePanel } from '../data/inPanel';
import { albumLyrics } from '../data/lyrics';
import { usePane } from '../data/shape';
import { friendJoined, friendName, friendOf, keptAs, laterItem, openSheet, useData } from '../data/store';
import { Cover } from '../components/Cover';
import { Icon, PlayIcon } from '../components/Icon';
import { openArtist } from '../components/Log';
import { BackOn, Pane, Shut } from '../components/Pane';
import { PlayLink } from '../components/PlayLink';
import { Title } from '../components/Title';
import { AlbumTracks, HowLong } from '../components/Tracks';
import { AlbumScreen, Heard, InReserve, OnDay } from '../screens/Album';

/** One album. In a low panel its cover has the whole height, in a square the title is beside it and the rest under it. */
export function AlbumPane({ id }: { id: string }) {
  const pane = usePane();
  const { w, h } = pane;
  // The page itself needs more height than this for a whole cover and its button.
  const shape = pane.shape === 'large' && h < 620 && w - h > 230 ? 'low' : pane.shape;
  return shape === 'tall' || shape === 'large' || !knownAlbum(id) ? <AlbumScreen id={id} /> : <Compact id={id} shape={shape} w={w} h={h} />;
}

function Compact({ id, shape, w, h }: { id: string; shape: 'strip' | 'rail' | 'low' | 'small'; w: number; h: number }) {
  const { state } = useData();
  const many = usePanel()!.many;
  useSaw(id);
  const a = album(id);
  const me = state.me;
  const newest = (x: { date: string }, y: { date: string }) => (x.date < y.date ? 1 : -1);
  const logs = [me, friendOf(me)].flatMap((u) => state.logs.filter((l) => l.albumId === id && l.userId === u).sort(newest));
  const kept = [me, friendOf(me)].map((u) => keptAs(state, u, id)).filter((k) => !!k);
  const saved = !!laterItem(state, me, id);
  const again = logs.some((l) => l.userId === me);
  const log = (text = again ? 'Log again' : 'Log it') => <button type="button" className="mainbar" onClick={() => openSheet({ kind: 'log', albumId: id })}>{text}</button>;
  const art = (size: number) => <div className="pn-art" data-part="cover" style={{ width: size, height: size }}><Cover album={a} px={size} slot="post" />{(shape === 'low' || shape === 'small') && <BackOn to="/library" />}</div>;
  const artist = <button type="button" className="flat artist-link ellipsis" onClick={() => openArtist(a.artist)}>{a.artist}</button>;
  const to = `Send to ${friendJoined() ? friendName() : 'a friend'}`;
  /** `words`: what they're called goes with them. */
  const acts = (words: boolean) => (
    <div className={`album-acts${words ? '' : ' bare'}`} data-part="acts">
      <PlayLink a={a} className="album-act"><span><PlayIcon size={15} /></span>{words && 'Play'}</PlayLink>
      <a className="album-act" href={albumLyrics(a)} target="_blank" rel="noreferrer" title="Lyrics, opens Genius" aria-label="Lyrics"><span><Icon name="mic" size={20} stroke={2.1} /></span>{words && 'Lyrics'}</a>
      <button type="button" className="album-act" aria-pressed={saved} aria-label={saved ? 'Saved' : 'Listen later'} title={saved ? 'Saved' : 'Listen later'} onClick={() => toggleLater(a.id)}><span><Icon name="mark" size={20} stroke={2.1} filled={saved} /></span>{words && (saved ? 'Saved' : 'Later')}</button>
      <button type="button" className="album-act" aria-label={to} title={to} onClick={() => openTalk({ kind: 'album', albumId: a.id })}><span><Icon name="send" size={20} stroke={2.1} /></span>{words && 'Send'}</button>
    </div>
  );

  if (shape === 'strip') {
    const room = w - h - 136;
    return (
      <Shut color={a.cover.bg} label={a.title} shape="strip">
        {art(h)}
        <div className="pn-head pn-grow" style={{ padding: '0 18px' }}><Title text={a.title} w={room - 36 - (room > 400 ? 200 : 0)} h={46} max={34} min={15} /><span className="by ellipsis">{a.artist}</span></div>
        {room > 400 && acts(false)}
        <div className="lg-go">{log(again ? 'Again' : 'Log it')}</div>
      </Shut>
    );
  }
  if (shape === 'rail') {
    return (
      <Shut color={a.cover.bg} label={a.title} shape="rail">
        {art(w)}
        <div className="pn-head" style={{ padding: '12px 10px' }}><Title text={a.title} w={w - 20} h={Math.min(150, h - w - 160)} max={24} min={13} /><span className="by ellipsis">{a.artist}</span></div>
        <div className="pn-push" />
        <div className="deck-go">{log(again ? 'Again' : 'Log it')}</div>
      </Shut>
    );
  }
  const about = <><OnDay a={a} />{kept.map((k) => <InReserve key={k.id} kept={k} big={false} />)}{logs.map((l) => <Heard key={l.id} log={l} big={false} />)}</>;
  if (shape === 'low') {
    const R = w - h;
    const two = R >= 560;
    const L = two ? Math.round(Math.max(290, Math.min(430, R * 0.48))) : R;
    const clear = two || !many ? 0 : 36;
    return (
      <Pane color={a.cover.bg} label={a.title} shape="low" className="alb">
        {art(h)}
        <div className="pn-right" style={{ flex: 'none', width: L }}>
          <div className="pn-col" data-scroll="">
            <div className="alb-head" data-part="head" style={{ padding: '12px 20px 0' }}>
              <Title as="h1" text={a.title} w={L - 40 - clear} h={Math.max(40, h * 0.25)} max={64} min={18} lh={1.02} track={-0.038} />
              <div className="album-by">{artist}<span className="soft ellipsis">{yearAndGenres(a)}</span>{h >= 250 && <HowLong album={a} />}</div>
            </div>
            {acts(L >= 330)}
            {about}
            {!two && <AlbumTracks album={a} />}
          </div>
          {log()}
        </div>
        {two && <div className="alb-tracks" data-scroll=""><AlbumTracks album={a} /></div>}
      </Pane>
    );
  }
  const c = Math.round(Math.max(108, Math.min(h * 0.44, w * 0.46)));
  return (
    <Pane color={a.cover.bg} label={a.title} shape="small" className="alb" foot={log()}>
      <div className="pn-col" data-scroll="">
        <div className="pn-row" style={{ height: c }}>
          {art(c)}
          <div className="alb-head pn-fill" data-part="head" style={{ padding: '12px 16px 0' }}>
            <Title as="h1" text={a.title} w={w - c - 32 - (many ? 30 : 0)} h={c - 12 - 24 - (c > 130 ? 46 : 22)} max={52} min={17} lh={1.02} track={-0.036} />
            <div className="album-by">{artist}<span className="soft ellipsis">{yearAndGenres(a)}</span>{c > 130 && <HowLong album={a} />}</div>
          </div>
        </div>
        {acts(w >= 330)}
        {about}
        <AlbumTracks album={a} />
      </div>
    </Pane>
  );
}
