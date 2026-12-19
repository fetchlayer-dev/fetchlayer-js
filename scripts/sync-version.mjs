#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const file = new URL('../src/version.ts', import.meta.url);
const src = await readFile(file, 'utf8');
const next = src.replace(/VERSION = '[^']*'/, `VERSION = '${version}'`);
if (next !== src) await writeFile(file, next);
