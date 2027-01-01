import type { ReactNode } from 'react';
import { usePane } from '../data/shape';
import { Icon, type IconName } from '../components/Icon';
import { Shut } from '../components/Pane';
import { Title } from '../components/Title';
import { Avatar } from '../components/ui';

/** Any other page: as it is, and pulled shut what it's called. */
export function Rest({ name, icon, children }: { name: string; icon?: IconName; children: ReactNode }) {
  const { w, h, shape } = usePane();
  if (shape !== 'strip' && shape !== 'rail') return children;
  const rail = shape === 'rail';
  return <Shut label={name} shape={shape} className="rest">{icon ? <Icon name={icon} size={26} stroke={2.1} /> : <Avatar size={34} />}<Title text={name} w={w - (rail ? 20 : 90)} h={rail ? Math.min(160, h - 90) : 64} max={rail ? 24 : 34} min={14} /></Shut>;
}
