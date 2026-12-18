#!/usr/bin/env node
import { haikuProvider } from './provider.mjs';
import { startAnalyst } from './server.mjs';

const apiKey = process.env.ANTHROPIC_API_KEY?.trim();

if (!apiKey) {
  console.error('Set ANTHROPIC_API_KEY in the Node environment before starting the local analyst.');
  process.exitCode = 1;
} else {
  try {
    const { url, explorerUrl } = await startAnalyst({ provider: haikuProvider(apiKey) });
    console.log(url);
    console.log(explorerUrl);
  } catch {
    console.error('Could not start the local analyst. Build the site with SITE_BASE=/ npm run site:build first.');
    process.exitCode = 1;
  }
}
