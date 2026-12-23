/** What stands under the map: where it comes from, and what is still on the shelves. */
import { VizBar } from 'vizfootprint/ui';
import { selectionForView } from 'vizfootprint/ui/binding';
import { VizTheme } from 'vizfootprint/ui/theme';
import type { Walk } from '../../network-page/steps';
import { useWidth } from '../../network-page/useWidth';
import { placeOf, places, reports, type Place } from './chain';
import { placesOn, suspects, type Found } from './found';
import type { Recall } from './session';
import { count, listed } from './words';

export function Source({ found }: { readonly found: Found }) {
  const guilty = suspects(found);
  return <section className="card" aria-labelledby="source">
    <h2 id="source">Where it comes from</h2>
    <dl className="ways">{reports.map((report) => <div key={report}>
      <dt>{report}, {count(placeOf(report).sick!, 'sick guest')}</dt>
      <dd>{found.has(report) ? listed(found.get(report)!) : 'Not asked yet'}</dd>
    </div>)}</dl>
    {guilty && <p className="both">On both lists: <b>{listed(guilty.map(({ place }) => place))}</b></p>}
    <p>This says where to look first. Only a test can prove it.</p>
  </section>;
}

const total = (shops: readonly Place[]) => shops.reduce((sum, { boxes }) => sum + boxes!, 0);
const every = places.filter(({ kind }) => kind === 'shop');

/** The shop a press on the bars names. Of several it is the last one. */
const shopIn = (value: unknown): unknown => (value !== null && typeof value === 'object' ? (value as { readonly values: readonly unknown[] }).values.at(-1) : value);

export function Shelves({ recall: { ask, letGo }, walk, em }: { readonly recall: Recall; readonly walk: Walk | undefined; readonly em: number }) {
  const [box, width] = useWidth();
  // who gets it is a question about shops. Where it comes from is not, so then all of them stand here
  const asked = walk?.derivation === 'downstream' ? walk : undefined, shops = asked ? placesOn(asked).filter(({ kind }) => kind === 'shop') : every;
  const calls = shops.filter(({ sick }) => sick === null), one = shops.find(({ place }) => place === walk?.seed);
  const scale = Math.min(em, width / 230);
  return <section className="card" aria-labelledby="shelves">
    <h2 id="shelves">Boxes still on the shelf</h2>
    <div ref={box}>{shops.length > 0 && <VizTheme tokens={{ typography: { scale: String(scale) } }}>
      <VizBar viewId="shelves" field="shop" ariaLabel="Boxes of salad on the shelf, by shop" width={width} height={190 * scale} data={shops.map(({ place, boxes }) => ({ category: place, count: boxes! }))}
        // these numbers are chosen here, so the chart offers no other column
        measurement={{ statistic: 'Boxes on the shelf', unit: 'boxes', scope: asked ? `shops that ${asked.seed} reaches` : 'all shops', window: 'now' }}
        // a press asks about the shop, as on the map, and the bar of that shop is marked
        selection={selectionForView(one ? [{ viewId: 'shelves', kind: 'point', field: 'shop', value: one.place }] : [], 'shelves')}
        onEmit={({ rawValue }) => { const shop = shopIn(rawValue); void (shop == null ? letGo() : ask(String(shop))); }} />
    </VizTheme>}</div>
    <p>{asked ? `${asked.seed} reaches ${count(total(shops), 'box')} in ${count(shops.length, 'shop')}. ${count(total(calls), 'box')} are in shops that do not know yet.` : `${count(total(shops), 'box')} in ${count(shops.length, 'shop')}. Press a field, and only the shops that got something from it stay.`} A press on a bar asks what leads to that shop.</p>
  </section>;
}
