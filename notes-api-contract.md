# Notes API contract · v1

Local base URL `http://127.0.0.1:3000`. Use UTF-8 JSON. This local exercise has no authentication. Each note has a server-generated UUID, a title and a body.

| Method and path | Request | Success |
| --- | --- | --- |
| GET /notes | Optional page, limit and sort | 200 with a page of notes |
| GET /notes/:id | Note ID in the path | 200 with one note |
| POST /notes | New note | 201 with the saved note and Location header |
| PUT /notes/:id | Full replacement | 200 with the saved note, preserving its ID |
| DELETE /notes/:id | No body | 204 with no body |

## Create and replace

Send Content-Type application/json. Both fields are required strings. Trim surrounding whitespace. Title must contain 1–120 characters and body 1–5000, measured in UTF-16 code units. Ignore extra fields, including client IDs. A replacement requires an existing note.

Example POST /notes request

```json
{"title":"Review","body":"Check the router tests."}
```

Example 201 response with Location /notes/12a043d0-2120-4b46-9e40-e48c4db62a88

```json
{"id":"12a043d0-2120-4b46-9e40-e48c4db62a88","title":"Review","body":"Check the router tests."}
```

## Listing

GET /notes?page=1&limit=10&sort=title sorts by title in ascending code unit order. Use -title for descending. Default order is insertion order. Page and limit are positive decimal integers without leading zeros. Defaults are 1 and 10. Maximum limit is 100. Pages beyond the last are empty.

```json
{"data":[],"page":1,"limit":10,"total":0,"totalPages":0}
```

## Errors

Errors have a string error property. Validation and query failures also include a fields object keyed by invalid field.

```json
{"error":"Validation failed","fields":{"title":"Expected 1–120 characters"}}
```

| Status | Meaning |
| --- | --- |
| 400 | Empty or malformed JSON, invalid query or invalid note |
| 404 | Unknown route or missing note |
| 405 | Unsupported method on a known route. Allow lists valid methods |
| 413 | Request exceeds 65536 bytes |
| 415 | Explicit content type other than application/json |
| 500 | Internal or storage error |
