import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLine, parseStream, summarize, StreamParseError } from '../src/events.ts';

test('parseLine normalizes a delta event', () => {
  const line = JSON.stringify({ event: 'delta', id: 'e1', ts: '2024-05-01T10:00:00Z', data: 'hello' });
  const event = parseLine(line, 3);
  assert.ok(event);
  assert.equal(event.kind, 'delta');
  assert.equal(event.id, 'e1');
  assert.equal(event.payload, 'hello');
  assert.equal(event.sequence, 3);
});

test('parseLine skips blank lines', () => {
  assert.equal(parseLine('   ', 1), null);
});

test('parseStream skips blanks and filters by kind', () => {
  const text = [
    '',
    JSON.stringify({ event: 'start', id: 's1' }),
    JSON.stringify({ event: 'delta', data: { n: 1 } }),
    JSON.stringify({ event: 'end', id: 'e1' })
  ].join('\n');
  const events = parseStream(text, { event: 'delta' });
  assert.equal(events.length, 1);
  assert.equal(events[0].payload, JSON.stringify({ n: 1 }));
});

test('parseStream summarizes known and unknown events', () => {
  const text = [
    JSON.stringify({ event: 'start' }),
    JSON.stringify({ event: 'delta' }),
    JSON.stringify({ event: 'end' }),
    JSON.stringify({ event: 'custom' })
  ].join('\n');
  const events = parseStream(text);
  assert.deepEqual(summarize(events), { start: 1, delta: 1, end: 1, error: 0, unknown: 1 });
});

test('malformed lines raise a line-numbered error', () => {
  assert.throws(
    () => parseLine('{', 7),
    (error: unknown) => error instanceof StreamParseError && error.line === 7
  );
});
