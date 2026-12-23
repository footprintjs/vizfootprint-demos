#!/usr/bin/env node
/**
 * Ask npm what one install brings, and write it down with the day it was asked.
 *
 *   npm run data:npm              # axios
 *   npm run data:npm -- express   # another package, into its own file
 *
 * npm itself decides what is installed: this runs `npm install <name>` in an
 * empty folder, for the lock file only, so nothing is downloaded or run. Then
 * the public registry says how large each package is and when that version was
 * published. A size the registry does not hold is `null`, never 0.
 *
 * Where the answer would not be true for everyone, or not whole, it stops and
 * says why: one package in two versions, or packages for one kind of computer.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REGISTRY = 'https://registry.npmjs.org/';
const request = process.argv[2] ?? 'axios';

const folder = mkdtempSync(join(tmpdir(), 'npm-install-'));
let lock;
try {
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'empty', version: '1.0.0', private: true }));
  execFileSync('npm', ['install', request, '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: folder, stdio: ['ignore', 'ignore', 'inherit'] });
  lock = JSON.parse(readFileSync(join(folder, 'package-lock.json'), 'utf8')).packages;
} finally {
  rmSync(folder, { recursive: true });
}

/** Where a package finds another: in the nearest `node_modules` above it, as Node looks. */
function find(from, name) {
  for (let at = from; ; at = at.slice(0, Math.max(0, at.lastIndexOf('/node_modules/')))) {
    const path = `${at && `${at}/`}node_modules/${name}`;
    if (lock[path]) return path;
    if (!at) return undefined;
  }
}
// the name as npm read it, without the version somebody may have asked for
const [asked] = Object.keys(lock[''].dependencies);
const paths = Object.keys(lock).filter(Boolean);
const nameOf = (path) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
const names = paths.map(nameOf);
if (new Set(names).size < names.length) throw new Error(`${asked} brings one package in two versions, and the page tells packages apart by name`);
const particular = paths.filter((path) => lock[path].os || lock[path].cpu || lock[path].libc).map(nameOf);
if (particular.length) throw new Error(`${asked} brings other packages to other computers (${particular.slice(0, 3).join(', ')} …), so no one list is true for everyone`);

const packages = await Promise.all(paths.map(async (path) => {
  const [name, { version, license }] = [nameOf(path), lock[path]];
  const answer = await fetch(REGISTRY + name.replace('/', '%2f'));
  if (!answer.ok) throw new Error(`${name}: the registry answered ${answer.status}`);
  const { versions, time } = await answer.json();
  const { unpackedSize, fileCount } = versions[version].dist;
  return { name, version, published: time[version].slice(0, 10), bytes: unpackedSize ?? null, files: fileCount ?? null, license: license ?? null };
}));
/** What a package asks for: its own dependencies, and those it wants beside it. npm installs both, except the ones a package can do without. */
const wanted = ({ dependencies, optionalDependencies, peerDependencies, peerDependenciesMeta }) =>
  Object.keys({ ...dependencies, ...optionalDependencies, ...Object.fromEntries(Object.entries(peerDependencies ?? {}).filter(([name]) => !peerDependenciesMeta?.[name]?.optional)) });
const needs = paths.flatMap((path) => wanted(lock[path]).flatMap((name) => {
  const to = find(path, name);
  return to ? [[nameOf(path), nameOf(to)]] : []; // npm may leave out an optional one
}));
const reached = new Set([asked]);
for (const one of reached) for (const [from, to] of needs) if (from === one) reached.add(to);
const loose = names.filter((name) => !reached.has(name));
if (loose.length) throw new Error(`nothing here says why ${loose.join(', ')} came with ${asked}`);

const line = (value) => JSON.stringify(value);
const file = `{
 "asked": ${line(asked)},
 "registry": ${line(REGISTRY)},
 "retrievedAt": ${line(new Date().toISOString())},
 "packages": [\n${packages.map((one) => `  ${line(one)}`).join(',\n')}\n ],
 "needs": [\n${needs.map((one) => `  ${line(one)}`).join(',\n')}\n ]
}\n`;
writeFileSync(fileURLToPath(new URL(`${asked.replace('/', '__')}.json`, import.meta.url)), file);
console.log(`${asked}: ${packages.length} packages, ${needs.length} needs, ${packages.filter(({ bytes }) => bytes === null).length} without a size`);
