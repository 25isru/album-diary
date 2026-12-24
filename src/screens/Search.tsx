import { useEffect, useRef } from 'react';
import { back, useRoute } from '../router';
import { AlbumResults, Field, SavedAlbums, useAlbumSearch } from '../components/AlbumPicker';
import { openAlbum } from '../components/Log';
import { Page, TitleBar } from '../components/Page';
import { IconButton } from '../components/ui';

/** What was typed, for coming back from an album. */
const typed = { current: '' };

/** Add to Listen later: search all albums and artists. Tap the bookmark to save an album, or open it. */
export function Search() {
  const { params } = useRoute();
  const asked = params.get('q');
  const started = useRef(false);
  if (!started.current && asked && !typed.current) typed.current = asked;
  started.current = true;
  const search = useAlbumSearch(typed);
  const close = () => {
    typed.current = '';
    back('/later');
  };
  // Leaving some other way starts over too; opening an album or artist doesn't.
  useEffect(() => () => {
    if (!/^#\/(album|artist)\//.test(window.location.hash)) typed.current = '';
  }, []);
  return (
    <Page noTabs className="searching" bar={(
      <>
        <TitleBar title="Add to Listen later"><IconButton icon="x" size={26} label="Close" onClick={close} /></TitleBar>
        <Field value={search.q} onChange={search.setQ} placeholder="Artist or album" autoFocus={!typed.current} />
      </>
    )}>
      {search.q.trim() ? <AlbumResults search={search} artists onPick={(a) => openAlbum(a.id)} /> : <SavedAlbums picksOnly onPick={(a) => openAlbum(a.id)} />}
    </Page>
  );
}
