# sparity-cli

A small TypeScript tool for reading newline-delimited event logs. It was built while learning how streaming parsers keep state, handle malformed input, and stay predictable at the command line.

## What it does

- Reads one JSON object per line from a file or stdin.
- Normalizes `start`, `delta`, `end`, and `error` events; anything else becomes `unknown`.
- Filters by event kind with `--event`.
- Stops after a fixed number of matches with `--limit`.
- Prints one structured record per line, or a count summary with `--stats`.

## Edge cases

- Blank lines are skipped.
- Invalid JSON raises a line-numbered `StreamParseError`.
- Missing `id` values fall back to `event-<line>`.
- `data` stays a string when it is already text, otherwise it is JSON encoded.
- The limit applies after filtering.

## Usage

```sh
node --experimental-strip-types src/cli.ts stream.log --event delta
node --experimental-strip-types src/cli.ts stream.log --event error --limit 5 --stats
cat stream.log | node --experimental-strip-types src/cli.ts - --event delta
```

Sample output:

```json
{"sequence":2,"id":"evt-2","kind":"delta","timestamp":"2024-05-01T10:00:02Z","payload":"hello","rawLength":58}
```

## Caveats

- The parser expects JSON Lines; plain text logs are rejected.
- The whole input is read into memory before parsing.
- This is a learning project, not a production log pipeline.

## Tests

```sh
npm test
```
