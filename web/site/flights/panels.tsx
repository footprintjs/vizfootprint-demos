/** What stands under the map and the list: how far the record can answer, and what its words mean. */
import { ends, handedOn } from './chain';
import { airlines, cancelled, lateOnes, planned, turnedAway } from './flights';
import { count, number } from './words';

const share = (n: number) => `${Math.round((100 * n) / handedOn.length)}%`;
const stops = [
  { says: 'where most of the delay began, and the record says why', n: ends.cause, known: true },
  { says: 'at a flight less than 15 minutes late: no reason is kept', n: ends.little },
  { says: 'because the flight before was on time, or not late enough', n: ends['on time'] + ends['too little'] },
  { says: 'because the flight before is not in the record', n: ends.none + ends.elsewhere + ends['turned away'] },
];

export function Ends() {
  return <section className="card far" aria-labelledby="ends">
    <h2 id="ends">How far the record can answer</h2>
    <p>{number(handedOn.length)} of the {number(lateOnes.length)} late flights lost time because their plane came in late. The walk back from them ends</p>
    <ul className="ends">{stops.map(({ says, n, known }) => <li key={says} className={known ? 'known' : undefined}>
      <span className="bar-of" style={{ width: share(n) }} aria-hidden="true" /><b>{share(n)}</b> {says}
    </li>)}</ul>
  </section>;
}

export function Meanings() {
  return <section className="card" aria-labelledby="meanings">
    <h2 id="meanings">What the words mean</h2>
    <dl className="meanings">
      <div><dt><i className="key handed" /> Came with the plane</dt><dd>The airline says that the plane came in late.</dd></div>
      <div><dt><i className="key airline" /> Airline</dt><dd>Repairs, crew, cleaning, loading, fuel.</dd></div>
      <div><dt><i className="key system" /> Air traffic</dt><dd>Too many planes, ordinary bad weather, work at the airport.</dd></div>
      <div><dt><i className="key weather" /> Extreme weather</dt><dd>A tornado, a blizzard, a hurricane.</dd></div>
      <div><dt><i className="key security" /> Security</dt><dd>A cleared terminal, broken scanners, long lines.</dd></div>
    </dl>
    <p>Airlines write these minutes down themselves, for flights that come in 15 minutes late or more. They do not write down which flight came before. This page works it out from the number of the plane, the time and the place, and it only believes a flight that was late enough itself.</p>
    <p>Of {count(planned, 'flight')} that day, by {airlines} airlines, {number(cancelled)} were cancelled and {number(turnedAway)} sent to another airport. They are not in the list. Dots that would cover each other on the map stand side by side.</p>
  </section>;
}
