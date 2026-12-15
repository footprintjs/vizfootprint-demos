import { createRoot } from 'react-dom/client';
import 'vizfootprint-ui/styles.css';
import { MapLab, type MapSource } from '../site/nndss/maps/MapLab.js';
import type { PreparedMap } from '../site/nndss/maps/prepare.js';

type Payload = Omit<MapSource, 'load'> & { prepared: Record<string, PreparedMap> };
const data: Payload = JSON.parse(document.getElementById('cdc-maps')!.textContent!);
const source: MapSource = {
  ...data,
  async load(disease) {
    if (!Object.hasOwn(data.prepared, disease)) throw new Error('This snapshot has no entry for that disease.');
    return data.prepared[disease]!;
  },
};
createRoot(document.getElementById('root')!).render(<MapLab source={source} offline />);
