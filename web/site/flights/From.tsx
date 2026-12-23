/** The airport by its name. */
import { useEffect, useRef, useState } from 'react';
import { airports } from './flights';
import { number } from './words';

const from = airports.filter(({ late }) => late > 0).sort((a, b) => a.name.localeCompare(b.name));

/** With the keys a closed list goes from name to name. Only the one a person comes to rest on is a step. */
export function From({ airport, pick }: { readonly airport: string | undefined; readonly pick: (airport: string | null) => unknown }) {
  const [passing, setPassing] = useState<string>(), keys = useRef(false);
  const rest = () => { if (passing === undefined) return; setPassing(undefined); if (passing !== (airport ?? '')) void pick(passing || null); };
  useEffect(() => { const wait = setTimeout(rest, 500); return () => clearTimeout(wait); }, [passing]);
  return <select id="from" value={passing ?? airport ?? ''} onKeyDown={() => { keys.current = true; }} onPointerDown={() => { keys.current = false; }} onBlur={rest}
    onChange={({ target: { value } }) => { if (keys.current) setPassing(value); else void pick(value || null); }}>
    <option value="">any airport</option>
    {from.map(({ airport, name, late }) => <option key={airport} value={airport}>{name} ({number(late)} late)</option>)}
  </select>;
}
