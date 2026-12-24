import type { Env, Filter } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function assertIdentifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) throw new HttpError(400, "Invalid table or column identifier");
  return value;
}
export function parseFilters(url: URL): Filter[] {
  const out: Filter[] = [];
  for (const [key, value] of url.searchParams.entries()) {
    const m = key.match(/^filter\[([A-Za-z_][A-Za-z0-9_]*)\]\[(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\]$/);
    if (!m) continue;
    if (value.length > 1000) throw new HttpError(400, "Filter value too long");
    out.push({ column: m[1], op: m[2], value });
  }
  return out;
}
export function parseLimit(url: URL, env: Env): number {
  const max = Math.min(Math.max(Number(env.MAX_PAGE_SIZE || 100), 1), 500);
  const n = Number(url.searchParams.get("limit") || 50);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, "limit must be a positive integer");
  return Math.min(n, max);
}
export function parseOffset(url: URL): number {
  const n = Number(url.searchParams.get("offset") || 0);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw new HttpError(400, "Invalid offset");
  return n;
}
export function parseOrder(url: URL): { orderBy?: string; orderDirection: "asc"|"desc" } {
  const raw = url.searchParams.get("order");
  if (!raw) return { orderDirection: "desc" };
  const [column, dir] = raw.split(".");
  assertIdentifier(column);
  if (dir && !["asc", "desc"].includes(dir.toLowerCase())) throw new HttpError(400, "Invalid order direction");
  return { orderBy: column, orderDirection: (dir || "asc").toLowerCase() as "asc"|"desc" };
}
export function parseBodyObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Request body must be a JSON object");
  return value as Record<string, unknown>;
}
export function corsHeaders(request: Request, env: Env): Headers {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "*").split(",").map(x => x.trim());
  const allowOrigin = allowed.includes("*") ? "*" : (allowed.includes(origin) ? origin : "null");
  return new Headers({
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-App-Token",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  });
}
export function json(request: Request, env: Env, data: unknown, status = 200): Response {
  const headers = corsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { status, headers });
}
export function getTableAllowed(env: Env, table: string, method: string): boolean {
  // Restrict accessible tables and operations using comma-separated bindings.
  const tables = (env as any).ALLOWED_TABLES as string | undefined;
  const operations = (env as any).ALLOWED_OPERATIONS as string | undefined;
  if (!tables || !tables.split(",").map(x=>x.trim()).includes(table)) return false;
  const op = method === "GET" ? "read" : method === "POST" ? "create" : method === "PATCH" ? "update" : "delete";
  return (operations || "read,create,update,delete").split(",").map(x=>x.trim()).includes(op);
}
