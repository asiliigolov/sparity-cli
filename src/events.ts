export type EventKind = 'start' | 'delta' | 'end' | 'error' | 'unknown';

export interface RawEvent {
  event?: unknown;
  data?: unknown;
  id?: unknown;
  ts?: unknown;
}

export interface ParsedEvent {
  sequence: number;
  id: string;
  kind: EventKind;
  timestamp: string | null;
  payload: string;
  rawLength: number;
}

export interface ParseOptions {
  event?: string;
  limit?: number;
}

const knownKinds = new Set(['start', 'delta', 'end', 'error']);

export class StreamParseError extends Error {
  line: number;

  constructor(line: number, message: string) {
    super(`line ${line}: ${message}`);
    this.name = 'StreamParseError';
    this.line = line;
  }
}

function normalizeKind(value: unknown): EventKind {
  if (typeof value !== 'string') {
    return 'unknown';
  }
  return knownKinds.has(value) ? (value as EventKind) : 'unknown';
}

function stringifyData(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value === undefined) {
    return '';
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function parseLine(line: string, sequence: number): ParsedEvent | null {
  const trimmed = line.trim();
  if (trimmed.length === 0) {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'invalid JSON';
    throw new StreamParseError(sequence, reason);
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new StreamParseError(sequence, 'expected a JSON object');
  }
  const record = raw as RawEvent;
  const kind = normalizeKind(record.event);
  const id = typeof record.id === 'string' && record.id.length > 0 ? record.id : `event-${sequence}`;
  const timestamp = typeof record.ts === 'string' ? record.ts : null;
  return {
    sequence,
    id,
    kind,
    timestamp,
    payload: stringifyData(record.data),
    rawLength: trimmed.length
  };
}

export function parseStream(text: string, options: ParseOptions = {}): ParsedEvent[] {
  if (options.limit !== undefined && (!Number.isInteger(options.limit) || options.limit < 0)) {
    throw new RangeError('limit must be a non-negative integer');
  }
  const limit = options.limit ?? Number.POSITIVE_INFINITY;
  const events: ParsedEvent[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (events.length >= limit) {
      break;
    }
    const parsed = parseLine(lines[index], index + 1);
    if (parsed === null) {
      continue;
    }
    if (options.event !== undefined && parsed.kind !== options.event) {
      continue;
    }
    events.push(parsed);
  }
  return events;
}

export function summarize(events: ParsedEvent[]): Record<EventKind, number> {
  const summary: Record<EventKind, number> = {
    start: 0,
    delta: 0,
    end: 0,
    error: 0,
    unknown: 0
  };
  for (const event of events) {
    summary[event.kind] += 1;
  }
  return summary;
}
