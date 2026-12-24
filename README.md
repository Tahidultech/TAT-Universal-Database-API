# TAT Universal Database API

Cloudflare Workers API gateway with interchangeable Supabase PostgreSQL REST and MySQL Hyperdrive adapters.

## Important deployment boundary

The source project is complete, but it cannot be connected to your private Cloudflare/Supabase/MySQL accounts from this ZIP. You must create the Worker, enter account-specific secrets, configure the database, and deploy using the Cloudflare dashboard or Wrangler. Never upload private credentials into this archive or Git.

## 1. Supabase setup

1. Create/open a Supabase project.
2. Run `sql/supabase-bootstrap.sql` in SQL Editor.
3. Copy Project URL and a Supabase secret key.
4. In Worker Settings > Variables and Secrets, add:
   - `SUPABASE_URL` (secret or variable)
   - `SUPABASE_SECRET_KEY` (Secret)
   - `DATABASE_PROVIDER` = `supabase`
   - `AUTH_MODE` = `api_token` for initial smoke test, or `jwt` after issuing JWTs
   - `API_TOKEN` (Secret; required for api_token and token issuance)
   - `JWT_SECRET` (Secret; at least 32 random characters)
   - `ALLOWED_TABLES` = comma-separated exact table allowlist
   - `ALLOWED_OPERATIONS` = `read,create,update,delete`
   - `MAX_PAGE_SIZE` = `100`
   - `MAX_BULK_ROWS` = `100`
5. Configure RLS policies for the Supabase role actually used. The Supabase secret key is privileged and bypasses normal end-user RLS expectations; do not expose it to clients. This initial adapter runs server-side using the secret key, so the Worker table allowlist and auth controls are critical. For true per-user RLS, forward a verified Supabase user JWT and use an appropriately scoped key rather than the secret key.

## 2. MySQL setup

1. Prepare a reachable MySQL 8 database and a least-privilege user.
2. In Cloudflare Dashboard > Workers & Pages > Hyperdrive, create a Hyperdrive config for the MySQL connection.
3. Bind it to this Worker using binding name `MYSQL`.
4. Set `DATABASE_PROVIDER=mysql`.
5. Set `ALLOWED_TABLES` and `ALLOWED_OPERATIONS`.
6. Tables must have an `id` column for find/update/delete. Use compatible types and explicit migrations.
7. If using local Wrangler deployment, configure a Hyperdrive binding in `wrangler.jsonc`; replace the placeholder ID only after creating it.

## 3. Local development

Requires Node.js 20+.

```bash
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars with your private credentials.
npm run typecheck
npm run dev
```

Do not commit `.dev.vars`.

## 4. Deploy

```bash
npx wrangler login
npx wrangler deploy
```

Set all production variables/secrets in Cloudflare Dashboard before testing. Configure a custom domain if desired.

## 5. Authentication

For initial integration, `AUTH_MODE=api_token` uses `X-App-Token`. This is suitable only for controlled smoke tests; a shared token embedded in an APK or desktop executable can be extracted.

For clients, use `AUTH_MODE=jwt` and send `Authorization: Bearer <JWT>`. The included `/api/v1/auth/token` endpoint is a bootstrap/demo token issuer protected by `API_TOKEN`; do not ship that bootstrap secret in a public client. In production, replace the bootstrap route with your trusted TAT License backend or a proper identity provider, and issue short-lived signed JWTs after device/license validation. `JWT_SECRET` must be private and rotated carefully.

## 6. API

Base: `/api/v1/db/{table}`

- GET `/api/v1/db/tat_stream?limit=50&offset=0&order=id.desc`
- GET `/api/v1/db/tat_stream/12`
- POST `/api/v1/db/tat_stream` with `{"data":{"name":"TAT Stream"}}`
- POST bulk with `{"data":[{"name":"A"},{"name":"B"}]}`
- PATCH `/api/v1/db/tat_stream/12` with `{"data":{"name":"Updated"}}`
- DELETE `/api/v1/db/tat_stream/12`
- Filters: `?filter[status][eq]=active`
- Operators: `eq, neq, gt, gte, lt, lte, like, ilike, is, in`
- Count: POST `/api/v1/db/tat_stream/count` with `{"filters":[]}` (count route is a starter endpoint; filter parsing can be extended).

Headers:
- API token mode: `X-App-Token: ...`
- JWT mode: `Authorization: Bearer ...`
- `Content-Type: application/json`

## 7. Operational limitations to resolve before production

- Table allowlist is mandatory. Add Worker vars `ALLOWED_TABLES` and `ALLOWED_OPERATIONS`.
- MySQL implementation assumes primary key column `id`; configure schema accordingly.
- Supabase secret-key adapter is privileged; table allowlisting is not a replacement for per-row authorization.
- Apply request-size limits, strict per-table schema validation, rate limiting, audit logs, and device/user authorization before production use.
- Cross-database migrations require explicit schema/data mapping and verification; switching provider alone does not migrate data.
- The MySQL Hyperdrive binding is account-specific and cannot be pre-populated in a portable ZIP.


## ZIP deployment note

Cloudflare Workers does not deploy a project by uploading this ZIP as a Worker artifact. Extract it and either push the folder contents to a GitHub/GitLab repository and connect it through Workers Builds, or deploy with Wrangler from a Node.js environment. The Hyperdrive ID and all credentials are account-specific and cannot be prefilled in a portable archive. The default config is for Supabase; do not add the MySQL binding unless you created a Hyperdrive configuration. See `wrangler.mysql.example.jsonc` for the MySQL configuration shape.
