# Week 5 · Inventory report

Use Node.js 22 or later. From the repository root run

```sh
cd week-5
npm ci
npm test
node dist/cli.js example.json
node dist/cli.js example.json csv > report.csv
```

The test command builds the project first. Use `npm run build` to compile without running tests.

## Input and output

Run `node dist/cli.js <file.json> [json|csv]`. The input must be a UTF-8 JSON array. Each product needs a unique nonblank string id and a nonnegative safe integer quantity. Additional fields are ignored. IDs are case-sensitive.

```json
[{"id":"pen","quantity":12},{"id":"book","quantity":0}]
```

The default JSON output contains one summary row. The same row becomes the first data line in CSV.

```json
[{"products":2,"units":12,"outOfStock":1}]
```

Products counts distinct IDs, units sums quantities and outOfStock counts zero quantities. An empty array yields three zeros. The whole input must fit in memory.

Timing goes to stderr, so redirecting stdout saves only the report. Bad arguments, unreadable files, invalid JSON, duplicate IDs, invalid products or an unsafe total produce an error on stderr and exit code 1. No partial report is printed.

## Code map

- Exercises 1–3 are in `src/generics.ts`. Retry counts the initial call and waits a fixed number of milliseconds between attempts. Pagination starts at page 1.
- Exercise 4 is in `src/exporters.ts`. The CSV exporter doubles embedded quotes and quotes fields containing commas, quotes or line breaks.
- Exercises 5–6 use the timing decorator on `InventoryReport.generate` in `src/report.ts`. The CLI entry point is `src/cli.ts`.
- `tests.mjs` tests the utilities and invokes the compiled CLI as a child process.
