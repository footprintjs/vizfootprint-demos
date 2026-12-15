#!/usr/bin/env node
import { startAnalyst } from './server.mjs';

const apiKey = process.env.ANTHROPIC_API_KEY?.trim();

if (!apiKey) {
  console.error('Set ANTHROPIC_API_KEY in the Node environment before starting the local analyst.');
  process.exitCode = 1;
} else {
  try {
    const { url } = await startAnalyst({
      provider: (body, signal) => fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'anthropic-version': '2023-06-01',
          'x-api-key': apiKey,
        },
        body: JSON.stringify(body),
        redirect: 'error',
        signal,
      }),
    });
    console.log(url);
  } catch {
    console.error('Could not start the local analyst. Build the site with SITE_BASE=/ npm run site:build first.');
    process.exitCode = 1;
  }
}
