import { createServer } from 'node:http';
import { once } from 'node:events';
import { builtSite } from './site.mjs';
import { MAX_BYTES, readJSON, requestBody, responseBody } from './messages.mjs';
import { intentRequest, intentResponse } from './intent.mjs';

const routes = new Map([
  ['/api/analyst/messages', { request: requestBody, reply: (message) => message, name: 'Messages' }],
  ['/api/chart-intent', { request: intentRequest, reply: intentResponse, name: 'chart intent' }],
]);
const DEFAULT_SITE = new URL('../../dist/site/', import.meta.url);
const report = (res, status, message) => {
  if (!res.destroyed) res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(message));
};

function fromDashboard(req, origin) {
  return req.headers.origin === origin && req.headers['x-cdc-analyst'] === '1'
    && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin')
    && /^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')
    && !req.headers['content-encoding'];
}

async function relay(req, res, provider, timeoutMs, route) {
  if (Number(req.headers['content-length']) > MAX_BYTES) return report(res, 413, { error: 'Request too large' });
  let body;
  try {
    body = route.request(await readJSON(req.iterator({ destroyOnReturn: false })));
  } catch (error) {
    if (error instanceof RangeError) return report(res, 413, { error: 'Request too large' });
  }
  if (!body) return report(res, 400, { error: 'Unsupported ' + route.name + ' request' });
  if (res.destroyed) return;

  const disconnect = new AbortController();
  res.once('close', () => disconnect.abort());
  const signal = AbortSignal.any([disconnect.signal, AbortSignal.timeout(timeoutMs)]);
  try {
    const response = await provider(body, signal);
    if (!response.ok) {
      await response.body?.cancel();
      return report(res, response.status === 429 ? 429 : 502, { error: 'Model request failed' });
    }
    const reply = await responseBody(response);
    signal.throwIfAborted();
    report(res, 200, route.reply(reply));
  } catch {
    if (signal.aborted) report(res, 504, { error: 'Model request timed out' });
    else report(res, 502, { error: 'Model request failed' });
  }
}

/** The CLI supplies a single fixed transport. Tests inject an offline one. */
export async function startAnalyst({ site = DEFAULT_SITE, provider, timeoutMs = 60_000 }) {
  const serve = await builtSite(site);
  let active = 0;
  const server = createServer({
    headersTimeout: 5_000, requestTimeout: 15_000, connectionsCheckingInterval: 1_000,
  }, async (req, res) => {
    res.setHeader('content-security-policy', "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; connect-src 'self' blob: data:");
    res.setHeader('x-frame-options', 'DENY');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('cache-control', 'no-store');
    if (req.headersDistinct.host?.length !== 1 || req.headers.host !== host) return res.writeHead(403).end();
    const route = routes.get(req.url);
    if (route) {
      if (req.method !== 'POST') return res.writeHead(405).end();
      res.shouldKeepAlive = false;
      if (!fromDashboard(req, origin)) return res.writeHead(403).end();
      if (route.request === intentRequest && ('authorization' in req.headers || 'x-api-key' in req.headers)) {
        return res.writeHead(403).end();
      }
      if (active >= 2) return report(res, 429, { error: 'Local analyst busy' });
      active++;
      try {
        await relay(req, res, provider, timeoutMs, route);
      } finally {
        active--;
      }
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    try {
      await serve(req, res);
    } catch {
      if (!res.headersSent) res.writeHead(404).end();
      else res.destroy();
    }
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  const origin = 'http://' + host;
  const close = () => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
  return { origin, url: origin + '/nndss/', explorerUrl: origin + '/education/explore/', close };
}
