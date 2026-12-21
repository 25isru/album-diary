import { openSheet } from '../data/store';
import { back } from '../router';
import { AlbumPicker } from '../components/AlbumPicker';
import { Icon } from '../components/Icon';

export function Search() {
  return (
    <>
      <main className="page no-tabs" style={{ paddingTop: 'calc(var(--safe-top) + 60px)' }}>
        <div style={{ marginTop: 8 }}>
          <AlbumPicker quickActions autoFocus onPick={(a) => openSheet({ kind: 'album', albumId: a.id })} />
        </div>
      </main>
      <header className="frost-header" style={{ paddingBottom: 8 }}>
        <div className="top-row" style={{ justifyContent: 'flex-start' }}>
          <button type="button" className="icon-btn quiet" aria-label="Back" onClick={() => back('/later')} style={{ marginLeft: -4 }}>
            <Icon name="chevronLeft" size={20} stroke={2} />
          </button>
          <h1 className="h">Find an album</h1>
        </div>
      </header>
    </>
  );
}
