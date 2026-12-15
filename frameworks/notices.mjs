import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

// These MIT-licensed archives omit the license file. Use the standard MIT text
// from the installed Zod package and each project's attribution.
const upstream = new Map([
  ['@cfworker/json-schema', ['Copyright (c) 2020 Jeremy Danyow', 'https://github.com/cfworker/cfworker/blob/main/LICENSE.md']],
  ['js-tiktoken', ['Copyright (c) 2022 OpenAI, Shantanu Jain', 'https://github.com/dqbd/tiktoken/blob/main/LICENSE']],
]);

export async function notices(root, outputs) {
  const packages = new Set();
  for (const { inputs } of outputs) {
    for (const [file, part] of Object.entries(inputs)) {
      const path = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1];
      if (part.bytesInOutput && path) packages.add(path);
    }
  }
  const content = [];
  for (const path of [...packages].sort()) {
    const dir = join(root, path);
    const { name, version, license } = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
    content.push([name, version, license].join(' '));
    const files = (await readdir(dir)).filter(file => /^(license|notice)(\..*)?$/i.test(file));
    if (files.length) {
      for (const file of files.sort()) content.push(await readFile(join(dir, file), 'utf8'));
    } else {
      if (license !== 'MIT' || !upstream.has(name)) throw new Error('Missing license for ' + name);
      const [copyright, url] = upstream.get(name);
      const standard = await readFile(join(root, 'node_modules/zod/LICENSE'), 'utf8');
      content.push(url, standard.replace(/^Copyright .*$/m, copyright));
    }
  }
  return content.join('\n\n');
}
