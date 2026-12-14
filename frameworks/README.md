# Static dashboard tool adapters

This private package builds four optional SDK adapters for the CDC map. A static page can pick an SDK and dispatch real tools against the current chart. A script selects the tool and arguments. No model chooses an action, no provider key enters the page and no cloud service is needed.

## Build and deploy

From this folder, use Node 22 or 24.

```sh
npm ci --ignore-scripts --strict-peer-deps --no-audit --no-fund
npm run build
```

From the demo root, `npm run site:frameworks` stages `index.mjs`,
`chunks/` and `THIRD_PARTY.txt` in the site's public assets. Keep them together
when moving the build to another static host. The native path uses the dashboard’s installed AgentFootprint and skips this optional bundle.

## Read one authorized turn

The [CDC runner](../web/site/nndss/framework/port.ts) uses the host session’s
tool port. This first read requests only the current revision, selection and row count.

```js
export async function readMap(framework, port, siteBase, signal) {
  const name = 'viz.whats_here';
  const args = { of: ['activeSelections', 'selectedRowCount', 'asOf'] };
  const tool = port.tools().find(t => t.name === name);
  if (!tool) throw Error('Read unavailable');
  const { runTool } = await import(new URL('frameworks/index.mjs', siteBase).href);
  return runTool(framework, [tool], (requested, input) => {
    signal.throwIfAborted();
    if (requested !== name) throw Error('Unexpected tool');
    return port.call(requested, input);
  }, name, args, { signal });
}
```

The dashboard passes the accepted revision to the next read as `since`.
The [context reader](../web/site/nndss/framework/context.ts) accepts a delta only for a matching base.
The demo-specific `desk.leading_region` compares values with map shapes.
`viz.dispatch` writes the proposed selection only after approval and a fresh check.
The five [theme palettes](../web/site/nndss/framework/themes.ts) are demo choices. Switching keeps the same session and resets the comparison.

Use one of `strands`, `langchain`, `langgraph` or `mistral`. The host supplies trusted `{ name, description, inputSchema }` records. Call with the original name and a JSON object. The result comes from the host. Keep the snapshot and mark together, refresh stale evidence, and wait for a confirmed result before announcing a point or selection. A proposal still requires the viewer’s approval.

For several calls in the same turn, use `const b = await bindTools(framework, tools, call, { signal })`. The bound SDK menu is `b.tools`. Resolve an original name with `b.alias(name)`, then call `b.invoke(alias, args)`. Name collisions are refused. Abort when the viewer switches session, SDK or chart scope. The host must check the same signal, viewer permissions and chart revision immediately before changing anything. Aborting a pending reply cannot undo an action already applied.

## What runs

| Choice | Browser execution |
| --- | --- |
| [AgentFootprintJS (native)](../web/site/nndss/framework/native.ts) | AgentFootprint 9.109.1 runs an Agent with a scripted provider and one defined tool. It uses the result from the dashboard. |
| [Strands Agents](https://strandsagents.com/docs/api/typescript/tool/index) | SDK factory tool and native invocation. JSON Schema calls also receive explicit argument checks. |
| [LangChain](https://docs.langchain.com/oss/javascript/langchain/tools) | Structured tool registered through the core tools package. |
| [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/graph-api) | Compiled graph with a dispatch node that invokes the structured tool. |
| [Mistral Chat](https://docs.mistral.ai/inference/conversations/function-calling) | The official SDK serializes the function declaration and decodes the function call. The host runs the named function. |

The entry imports the chosen adapter on demand. Only browser code is emitted. The Strands package also exports a Node file store. Its unused import of `path` is left for tree shaking. The build refuses any remaining external import or retained file store. There are no SDK substitutes.

## Check the build

Install the matching Playwright Chromium headless shell once if needed and run the suite.

```sh
npx --no-install playwright-core install chromium-headless-shell
npm test
```

The test routes a nested static URL to the local files in Chromium. The page accepts scripts only from its own origin and blocks connections. Each SDK runs 25 assertions covering dispatch, chart evidence, approval cancellation, malformed input and host failures. The log includes requested files and the sum of their raw and gzip-compressed sizes. The gzip estimates exclude HTTP overhead. The test checks a small chart fixture. The real CDC page has a separate integration test.


## Check the dashboard integration

With both installs prepared and Chromium available, run these from the demo root.

```sh
npm run site:frameworks
SITE_BASE=/vizfootprint-demos/ npm run site:build
node scripts/frameworks-browser.mjs
```

The separate [local Analyst](../scripts/local-analyst/README.md) uses AgentFootprint for the chat loop and the selected adapter for dashboard tool execution.

The integration checks cover native loading, SDK selection, theme changes, phone layouts, chart changes, declined proposals, approval and replay.
