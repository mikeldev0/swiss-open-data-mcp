import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';

// Test inputs and assertions belong next to the code under test. No recorded payloads,
// alternate implementations, or simulated services, including in the live smoke suite.
const prohibitedPath =
  /(?:^|[_.-])(?:mocks?|fixtures?|stubs?|fakes?|snapshots?)(?:$|[_.-])|\.snap$/i;
/** @type {[RegExp, string][]} */
const banned = [
  [
    /\b(?:vi|vitest\s*\.|jest|sinon|nock|msw|fetch-mock|mockdate|MockAgent|MockPool)\b/i,
    'mocking API',
  ],
  [
    /\b(?:mock|stub|fake|fixture|spyOn|useFakeTimers|setSystemTime)\w*|\w+(?:Mock|Fixture|Stub|Fake)\b/,
    'test double or fixture',
  ],
  [/\b(?:toMatch(?:Inline|File)?Snapshot|toThrowErrorMatching(?:Inline)?Snapshot)\b/, 'snapshot'],
  [
    /\bnew\s+(?:globalThis\.)?Response\b|\bResponse\s*\.\s*(?:json|redirect|error)\b/,
    'simulated response',
  ],
  [
    /\b(?:globalThis|window|Date|performance)\s*\.\s*\w+\s*=(?!=)|\b(?:defineProperty|replaceProperty)\s*\(\s*(?:globalThis|window|Date|performance)\b/,
    'global override',
  ],
  [
    /\b(?:fetcher|fetch|querySelector(?:All)?|getCollection|limit|send)\s*:\s*(?:async\b|function\b|\()/,
    'injected implementation',
  ],
  [/\bas\s+unknown\s+as\s+(?:HTMLElement|Document|Response|Window)\b/, 'simulated platform object'],
];

/** @param {string} path @param {string} reason */
function fail(path, reason) {
  console.error(`${path}: ${reason} is prohibited`);
  process.exitCode = 1;
}

/** @param {string} path */
function checkSource(path) {
  const source = readFileSync(path, 'utf8');
  for (const [pattern, reason] of banned) {
    const match = pattern.exec(source);
    if (match) fail(`${path}:${source.slice(0, match.index).split('\n').length}`, reason);
  }
  if (!path.startsWith(join('test', 'smoke') + sep) && /\bfetch\s*\(/.test(source))
    fail(path, 'network access outside smoke');
}

/** @param {string} directory */
function scan(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink() || prohibitedPath.test(entry.name))
      fail(path, 'fixture or test double');
    else if (entry.isDirectory()) scan(path);
    else if (entry.name.endsWith('.ts')) checkSource(path);
    else fail(path, 'non-TypeScript test asset');
  }
}

scan('test');
