# Week 6 · HTTP API

Node.js 22.17+ or 24+. Strict TypeScript with node:http and no framework. Run from week-6.

```sh
npm ci
npm test
npm start
```

Tests compile first. For a build without tests run `npm run build`. The server binds to 127.0.0.1 on port 3000 by default. Override PORT or DATA_FILE through the environment. Stop with Ctrl+C. SIGINT and SIGTERM stop new connections and let active requests and pending writes finish. Two process signal tests are skipped on Windows because child process signals behave differently there.

## Routes

| Method | Path | Result |
| --- | --- | --- |
| GET | /health | Status ok |
| GET | /time | UTC time in ISO 8601 format |
| POST | /echo | Echo any valid JSON value |
| POST | /items | 201 and Location. Requires a nonblank string name and a positive numeric price |
| GET | /items/:id | One item or 404 |
| GET | /items?page=1&limit=10&sort=-price | Page of items. Sort by name or price, prefix with - for descending |
| GET, POST | /notes | List or create notes |
| GET, PUT, DELETE | /notes/:id | Read, replace or delete a note |

See [Notes API contract](notes-api-contract.md) for examples and pagination rules. Both collections use the same paging format. Unknown routes return 404. Unsupported methods return 405 with Allow. JSON bodies are limited to 64 KiB. Invalid fields produce a 400 response with a fields object.

## Try it in another PowerShell terminal

```powershell
$base = 'http://127.0.0.1:3000'
Invoke-RestMethod "$base/health"
$item = Invoke-RestMethod "$base/items" -Method Post -ContentType 'application/json' -Body '{"name":"Book","price":3}'
Invoke-RestMethod "$base/items/$($item.id)"
Invoke-RestMethod "$base/items?sort=-price&limit=5"
Invoke-RestMethod "$base/notes" -Method Post -ContentType 'application/json' -Body '{"title":"Review","body":"Check tests"}'
```

## Storage

The first successful write creates data/db.json. The storage module queues writes and replaces the file via a temporary file. Use one process per file. This exercise reads the full data set into memory. Tests use temporary directories.
