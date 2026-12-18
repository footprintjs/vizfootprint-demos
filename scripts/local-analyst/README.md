# Ask Claude Haiku about the CDC and UAE dashboards locally

First follow the [repository setup](../../README.md#first-this-repo-needs-its-library-beside-it) on Node 22 or 24, including the framework install. Build from the demo repository root with the API key out of the build environment.

```sh
npm run site:frameworks
SITE_BASE=/ npm run site:build
```

Supply `ANTHROPIC_API_KEY` to the Node process through your normal environment manager. Run `npm run site:live` and open either printed URL. Use Ctrl+C to stop the server.

## Ask for a chart

| Dashboard | Where to look | Example |
| --- | --- | --- |
| CDC at `/nndss/` | **Chart ideas** | Which areas reported the most cases? |
| UAE at `/education/explore/` | **Graduates** | Show the distribution of graduates across fields of study. |

Type a question under **Ask Claude Haiku** and choose **Suggest chart**. Try “Make that a trend instead.” Each submission can incur a charge. You can also choose a goal manually without calling Claude.

The browser posts only the question, dashboard title, measure, category label and current goal to `/api/chart-intent`. The title can include the selected disease or area. Keep sensitive information out of the question. The local server sends these details and the fixed `chartIntentTool` schema to Anthropic. The model chooses `compare`, `trend`, `distribution` or `unsupported`. The dashboard keeps the rows in the browser and uses VizFootprint to check the available fields and draw a chart. A request for an unavailable measure, such as tuition on the graduates chart, should leave the goal unchanged.

The connector returns the goal, provider message ID, model ID and input and output token counts. Each chart request allows a single tool call and at most 160 output tokens. Missing or malformed tool responses cause an error.

## Chat with the CDC analyst

Choose **Analyst → Enable live Claude Haiku**. Try “Which filters are active?” Select a disease bar, then ask “What changed?” Allow a proposed dashboard change only when you want it. The local example limits path actions to listing. Changes to the selection, chart, analysis or bookmark require confirmation. Compare map always runs its guided example separately.

AgentFootprint 9.109.1 runs this demo's chat. The active framework routes dashboard tool calls. Changing tabs or switching to the script clears the conversation while preserving the chart history. Claude remains the model on every tab, including Mistral.

The process serves the existing build on a random port on `127.0.0.1`. It enables chart questions on these two pages and chat on the CDC page alone. The original files and the public static site remain unchanged. No browser credential, .env file loader or relay URL setting is needed.

The same-origin Messages endpoint uses Claude Haiku 4.5. Questions, dashboard context, chat history, tool definitions and tool results sent by the desk go to Anthropic and can incur charges. Node sends the provider key only to the fixed Messages endpoint. Dashboard tools run in the browser.

Use this on a trusted single-user machine. The local origin checks do not authenticate other processes on that machine. Keep the listener private and avoid port forwarding. Never place a key in a Vite variable or commit one.

## Boundaries

The chat endpoint handles non-streaming text and client tools, with a fixed 2,048 output-token limit. Both endpoints cap each request and response at 512 KiB and share a limit of two concurrent requests. Calls time out at 60 seconds, and closing the browser request cancels the provider fetch. Streaming, thinking blocks, images and hosted tools are outside this example.

## Opt-in live browser test

After building for `/` and installing Chromium, run `npm run intent:live`
in the same server-side environment. This makes up to eight billable
Haiku requests, four per dashboard. To test just one, use
`npm run intent:live -- uae` or `npm run intent:live -- cdc`.
The script checks the actual marks, compares the underlying values across
renderings and checks that an unsupported request leaves the trend intact.
It prints the model, token counts and a truncated hash of each response ID.
The live check is separate from CI.

## Offline checks

```sh
node --test scripts/local-analyst/*.test.mjs
# With the / build above and Playwright Chromium installed
node scripts/analyst-browser.mjs
SITE_BASE=/ npm run intent:check
```

Tests exercise the loopback server with temporary static assets and an injected transport. They require no API key and make no external calls.
