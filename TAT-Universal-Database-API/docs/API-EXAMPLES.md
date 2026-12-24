# API examples

All requests use the Worker base URL and one auth mode.

GET:
`GET /api/v1/db/tat_stream?limit=20&order=id.desc`

Filter:
`GET /api/v1/db/tat_stream?filter[status][eq]=active`

Create:
`POST /api/v1/db/tat_stream`
`{"data":{"name":"Demo","status":"active"}}`

Bulk create:
`POST /api/v1/db/tat_stream`
`{"data":[{"name":"One"},{"name":"Two"}]}`

Update:
`PATCH /api/v1/db/tat_stream/1`
`{"data":{"status":"inactive"}}`

Delete:
`DELETE /api/v1/db/tat_stream/1`
