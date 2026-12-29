import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Mocks and fixtures are banned: tests use real code and catalogues, and provider
// behavior is checked against production by the smoke suite (`npm run smoke`).
/** @type {[RegExp, string][]} */
const banned = [
  [/\bvi\s*\./, 'Vitest mocking/timer APIs (vi.*)'],
  [/\.mock[A-Z(]/, 'mock methods (.mock*)'],
  [/\bnew\s+Response\s*\(/, 'simulated responses (new Response)'],
  [/\bResponse\.json\s*\(/, 'simulated responses (Response.json)'],
  [/\bfixtures?\b/i, 'fixtures'],
  [/\bstub/i, 'stubs'],
  [/\bfetcher\s*:\s*(async|\()/, 'injected fake fetchers'],
];

/** @type {string[]} */
const failures = [];
if (existsSync('test/fixtures')) failures.push('test/fixtures: fixture directory is banned');

/** @param {string} path */
function scanFile(path) {
  if (!/\.(ts|js|mjs|json)$/.test(path)) return;
  const text = readFileSync(path, 'utf8');
  for (const [pattern, label] of banned) {
    if (pattern.test(text)) failures.push(`${path}: ${label} are banned`);
  }
}

/** @param {string} dir */
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) scan(path);
    else scanFile(path);
  }
}
scan('test');

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
