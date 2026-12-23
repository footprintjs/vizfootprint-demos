/** What stands under the map and the list: how far the record can answer, and what its words mean. */
import { airlines, cancelled, lateOnes, planned, turnedAway } from './flights';
import { answers } from './origin';
import { count, number } from './words';

const all = [
  { says: 'on that flight itself', n: answers.itself, known: true },
  { says: 'on an earlier flight of the same plane', n: answers.earlier, known: true },
  { says: 'bit by bit, on several flights', n: answers.several, known: true },
  { says: 'the record does not say it', n: answers.unknown },
];

export function HowFar() {
  return <section className="card far" aria-labelledby="far">
    <h2 id="far">How far the record can answer</h2>
    <p>Where did most of the delay begin? For the {number(lateOnes.length)} late flights:</p>
    <ul className="ends">{all.map(({ says, n, known }) => <li key={says} className={known ? 'known' : undefined}>
      <span className="bar-of" style={{ width: `${((100 * n) / lateOnes.length).toFixed(1)}%` }} aria-hidden="true" /><b>{number(n)}</b> {says}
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
    <p>Airlines write these minutes down themselves, for flights that come in 15 minutes late or more. They do not write down which flight came before. This page finds it by the number of the plane, the times and the places. It believes that flight only if this plane flew all of it, and came in where the next one left, no more than two hours before that one was to leave. And it must have been late by at least as many minutes as the next one lost, or by up to 14 fewer, because airlines count in ways of their own.</p>
    <p>A plane can also make up time. So the page names a flight only if it brought more than half of the delay, whichever minutes the plane made up.</p>
    <p>Of {count(planned, 'flight')} that day, by {airlines} airlines, {number(cancelled)} were cancelled and {number(turnedAway)} had to land somewhere else. The other counts on this page leave these out. Dots that would cover each other on the map stand side by side.</p>
  </section>;
}
