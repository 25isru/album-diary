import { BackBar, Page } from '../components/Page';
import { Choosing, Say } from '../components/Say';
import { useTalk } from '../components/Talk';
import { useSize } from '../data/media';
import { friendOf, useData, userName } from '../data/store';
import { back } from '../router';

/** Everything you've said to each other. On a computer with room for it, it's beside the page instead (Dock.tsx). */
export function Messages() {
  const { state } = useData();
  const { w } = useSize();
  const { list, over, find, down, toEnd } = useTalk();
  return (
    <Page noTabs up className="dm" label="Messages" bar={<BackBar title={userName(friendOf(state.me))} onBack={() => back('/today')}>{find}</BackBar>} foot={<><Say onSaid={toEnd}>{down}</Say><Choosing w={w} />{over}</>}>
      {list}
    </Page>
  );
}
