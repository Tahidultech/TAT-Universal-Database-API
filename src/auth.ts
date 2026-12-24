import type { Env } from "./types";
import { HttpError } from "./utils";

function b64url(input: string): string {
  return btoa(input).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function decodeB64Url(input: string): string {
  const s = input.replace(/-/g, "+").replace(/_/g, "/");
  return atob(s + "=".repeat((4 - s.length % 4) % 4));
}
async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
export async function verifyAuth(request: Request, env: Env): Promise<void> {
  if (env.AUTH_MODE === "api_token") {
    if (!env.API_TOKEN || request.headers.get("X-App-Token") !== env.API_TOKEN) throw new HttpError(401, "Unauthorized");
    return;
  }
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !env.JWT_SECRET) throw new HttpError(401, "Missing bearer token or JWT secret");
  const parts = token.split(".");
  if (parts.length !== 3) throw new HttpError(401, "Invalid JWT");
  const expected = await hmac(env.JWT_SECRET, `${parts[0]}.${parts[1]}`);
  if (expected !== parts[2]) throw new HttpError(401, "Invalid JWT signature");
  let payload: any;
  try { payload = JSON.parse(decodeB64Url(parts[1])); } catch { throw new HttpError(401, "Invalid JWT payload"); }
  if (payload.exp && payload.exp <= Math.floor(Date.now()/1000)) throw new HttpError(401, "JWT expired");
  if (payload.iss !== "tat-universal-api") throw new HttpError(401, "Invalid JWT issuer");
}
export async function issueJwt(subject: string, role: string, env: Env, ttlSeconds = 3600): Promise<string> {
  if (!env.JWT_SECRET) throw new HttpError(500, "JWT_SECRET is not configured");
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iss: "tat-universal-api", sub: subject, role, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+ttlSeconds }));
  const input = `${header}.${payload}`;
  return `${input}.${await hmac(env.JWT_SECRET, input)}`;
}
