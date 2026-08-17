import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, runCli } from '../src/cli.ts';

test('parseArgs accepts a file, event filter, and limit', () => {
  const options = parseArgs(['stream.log', '--event', 'delta', '--limit', '2']);
  assert.equal(options.file, 'stream.log');
  assert.equal(options.event, 'delta');
  assert.equal(options.limit, 2);
});

test('runCli filters stdin records', () => {
  const lines: string[] = [];
  const errors: string[] = [];
  const input = [
    JSON.stringify({ event: 'start' }),
    JSON.stringify({ event: 'delta', id: 'd1', data: 'x' }),
    JSON.stringify({ event: 'delta', id: 'd2', data: 'y' })
  ].join('\n');
  const code = runCli(['-', '--event', 'delta'], {
    out: (line) => lines.push(line),
    err: (line) => errors.push(line),
    readStdin: () => input
  });
  assert.equal(code, 0);
  assert.equal(errors.length, 0);
  assert.equal(lines.length, 2);
  const first = JSON.parse(lines[0]) as { id: string; kind: string };
  assert.equal(first.id, 'd1');
  assert.equal(first.kind, 'delta');
});

test('runCli reports malformed input', () => {
  const errors: string[] = [];
  const code = runCli(['-'], {
    out: () => undefined,
    err: (line) => errors.push(line),
    readStdin: () => '{'
  });
  assert.equal(code, 1);
  assert.match(errors[0], /line 1/);
});

test('parseArgs rejects unknown flags', () => {
  assert.throws(() => parseArgs(['--wat']), /unknown option/);
});
