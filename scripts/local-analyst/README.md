# Ask Claude about the CDC dashboard locally

First follow the [repository setup](../../README.md#first-this-repo-needs-its-library-beside-it) on Node 22 or 24, including the framework install. Build from the demo repository root with the API key out of the build environment.

```sh
npm run site:frameworks
SITE_BASE=/ npm run site:build
```

Supply `ANTHROPIC_API_KEY` to the Node process through your normal environment manager. Run `npm run site:live` and open the printed `http://127.0.0.1:<port>/nndss/` URL in a browser. Use Ctrl+C to stop the server.

Choose **Analyst → Enable live Claude Haiku**. Try “Which filters are active?” Select a disease bar, then ask “What changed?” Allow a proposed dashboard change only when you want it. The local example limits path actions to listing. Changes to the selection, chart, analysis or bookmark require confirmation. Compare map always runs its guided example separately.

AgentFootprint 9.109.1 runs this demo's chat. The active framework routes dashboard tool calls. Changing tabs or switching to the script clears the conversation while preserving the chart history. Claude remains the model on every tab, including Mistral.

The process serves the existing build on a random local port. Only its CDC HTML receives the model setting. The original files and the public static site remain unchanged. No browser credential, .env file loader or relay URL setting is needed.

The same-origin Messages endpoint uses Claude Haiku 4.5. Questions, dashboard context, chat history, tool definitions and tool results sent by the desk go to Anthropic and can incur charges. Node sends the provider key only to the fixed Messages endpoint. Dashboard tools run in the browser.

Use this on a trusted single-user machine. The local origin checks do not authenticate other processes on that machine. Keep the listener private and avoid port forwarding. Never place a key in a Vite variable or commit one.

## Boundaries

The endpoint handles non-streaming text and client tools, with a fixed 2,048 output-token limit. Each message request and response is capped at 512 KiB. At most two model requests may run at once. Calls time out at 60 seconds, and closing the browser request cancels the provider fetch. Streaming, thinking blocks, images and hosted tools are outside this example.

## Offline checks

```sh
node --test scripts/local-analyst/*.test.mjs
# With the / build above and Playwright Chromium installed
node scripts/analyst-browser.mjs
```

Tests exercise the loopback server with temporary static assets and an injected transport. They require no API key and make no external calls.
