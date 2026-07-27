import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseStream, summarize, StreamParseError } from './events.ts';

export interface CliOptions {
  file: string;
  event?: string;
  limit?: number;
  stats: boolean;
  help: boolean;
}

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
  readStdin: () => string;
}

const usage = `sparity - parse newline-delimited stream events

Usage:
  sparity <file> [--event kind] [--limit n] [--stats]
  sparity - [--event kind]

Options:
  --event kind   keep only matching event kinds
  --limit n      stop after n matching records
  --stats        print a count summary instead of records
  --help, -h     show this message`;

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { file: '', stats: false, help: false };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--stats') {
      options.stats = true;
      continue;
    }
    if (arg === '--event') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error('--event needs a value');
      }
      options.event = value;
      index += 1;
      continue;
    }
    if (arg === '--limit') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error('--limit needs a value');
      }
      const limit = Number(value);
      if (!Number.isInteger(limit) || limit < 0) {
        throw new Error('--limit must be a non-negative integer');
      }
      options.limit = limit;
      index += 1;
      continue;
    }
    if (arg.startsWith('--')) {
      throw new Error(`unknown option ${arg}`);
    }
    positional.push(arg);
  }
  if (positional.length > 1) {
    throw new Error('expected at most one input file');
  }
  options.file = positional[0] ?? '-';
  if (!options.help && options.file.length === 0) {
    throw new Error('input file is required');
  }
  return options;
}

export function runCli(argv: string[], io: CliIo): number {
  try {
    const options = parseArgs(argv);
    if (options.help) {
      io.out(usage);
      return 0;
    }
    const text = options.file === '-' ? io.readStdin() : readFileSync(options.file, 'utf8');
    const events = parseStream(text, { event: options.event, limit: options.limit });
    if (options.stats) {
      io.out(JSON.stringify({ total: events.length, byKind: summarize(events) }));
      return 0;
    }
    for (const event of events) {
      io.out(JSON.stringify(event));
    }
    return 0;
  } catch (error) {
    if (error instanceof StreamParseError) {
      io.err(`sparity: ${error.message}`);
    } else if (error instanceof Error) {
      io.err(`sparity: ${error.message}`);
    } else {
      io.err('sparity: unknown error');
    }
    return 1;
  }
}

export function main(): void {
  const code = runCli(process.argv.slice(2), {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
    readStdin: () => readFileSync(0, 'utf8')
  });
  process.exitCode = code;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
