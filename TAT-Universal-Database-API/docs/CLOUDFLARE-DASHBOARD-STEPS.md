# Cloudflare Dashboard steps

1. Workers & Pages -> Create -> Worker; create `tat-universal-database-api`.
2. Deploy once, then open Worker -> Settings -> Variables and Secrets.
3. Add `DATABASE_PROVIDER`, `AUTH_MODE`, `ALLOWED_ORIGINS`, `ALLOWED_TABLES`, `ALLOWED_OPERATIONS`, `MAX_PAGE_SIZE`, `MAX_BULK_ROWS`.
4. Add secrets `SUPABASE_SECRET_KEY`, `API_TOKEN`, `JWT_SECRET`; add `SUPABASE_URL` as variable.
5. For MySQL: Cloudflare -> Hyperdrive -> Create configuration -> MySQL connection string; attach binding named `MYSQL` to Worker. Then set `DATABASE_PROVIDER=mysql`.
6. Upload/deploy source using Wrangler CLI or connect a Git repository. A ZIP upload alone is not a native Worker deployment format; Worker source must be deployed/built through Wrangler or Cloudflare's supported Git integration.
7. Test `/health`, then authenticated CRUD requests.
