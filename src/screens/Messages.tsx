import { useState } from 'react';
import { BackBar, Page } from '../components/Page';
import { useTakes } from '../components/takes';
import { carries } from '../components/moves';
import { Choosing, Say } from '../components/Say';
import { useTalk } from '../components/Talk';
import { focusSay, getDraft, setDraft } from '../data/draft';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { friendOf, useData, userName } from '../data/store';
import { back } from '../router';

/** Everything you've said to each other. On a computer with room for it, it's beside the page instead (Dock.tsx). */
export function Messages() {
  const { state } = useData();
  const { w } = useSize();
  const { list, over, find, down, toEnd } = useTalk();
  // In a panel, any cover from another one can be let go on it.
  const panel = usePanel();
  const [dropping, setDropping] = useState<'far' | 'near' | undefined>();
  useTakes({
    over: () => {
      setDropping('near');
      return true;
    },
    out: () => setDropping(undefined),
    take: (albumId, ghost) => {
      setDropping(undefined);
      carries(ghost); // the bar takes it from here
      setDraft({ attach: { kind: 'album', albumId }, pick: undefined, of: undefined, ...(getDraft().edit && { edit: undefined, text: '' }) });
      focusSay();
    }
  });
  const name = userName(friendOf(state.me));
  return (
    <Page noTabs up className="dm" label="Messages" bar={panel ? <><h1 className="back-title ellipsis">{name}</h1><div className="bar-end">{find}</div></> : <BackBar title={name} onBack={() => back('/today')}>{find}</BackBar>} foot={<><Say dropping={dropping} onSaid={toEnd}>{down}</Say><Choosing w={w} />{over}</>}>
      {list}
    </Page>
  );
}
