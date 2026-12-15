import { useEffect, useState } from 'react';
import { limits, planRoute, scenarios } from './engine.js';

const format = new Intl.NumberFormat('en-US');

export function EngineExample() {
  const [scenario, choose] = useState<(typeof scenarios)[number]>(scenarios[0]);
  const [wasm, enable] = useState(true);
  const [plan, setPlan] = useState<{ label: string; wasm: boolean; result: string }>();

  useEffect(() => {
    let current = true;
    const report = (result: string) => {
      if (current) setPlan({ label: scenario.label, wasm, result });
    };
    void planRoute(scenario.stats, wasm).then(({ result }) => report(result), () => report('Plan unavailable'));
    return () => { current = false; };
  }, [scenario, wasm]);

  return (
    <section className="geo-engine" aria-label="Execution plan">
      <h3>Where would this run?</h3>
      <p>
        Try a plan without running a query. Example limits are {format.format(limits.maxMemoryRows)} rows
        and {limits.maxMemoryBytes / 2 ** 20} MiB in memory, or {format.format(limits.maxWasmRows)} rows
        and {limits.maxWasmBytes / 2 ** 20} MiB in DuckDB-WASM.
      </p>
      <div className="geo-engine-options" role="group" aria-label="Estimated data size">
        {scenarios.map(item => (
          <button type="button" key={item.label} aria-pressed={scenario === item} onClick={() => choose(item)}>
            {item.label}
          </button>
        ))}
      </div>
      <label><input type="checkbox" checked={wasm} onChange={e => enable(e.target.checked)} /> DuckDB-WASM available</label>
      <output aria-live="polite">
        Planned route · {plan?.label === scenario.label && plan.wasm === wasm ? plan.result : 'Choosing…'}
      </output>
    </section>
  );
}
