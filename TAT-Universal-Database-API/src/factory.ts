import type { Env, DatabaseAdapter } from "./types";
import { SupabaseAdapter } from "./adapters/supabase";
import { MySqlAdapter } from "./adapters/mysql";
import { HttpError } from "./utils";
export function createAdapter(env:Env):DatabaseAdapter {
  if(env.DATABASE_PROVIDER==="supabase")return new SupabaseAdapter(env);
  if(env.DATABASE_PROVIDER==="mysql")return new MySqlAdapter(env);
  throw new HttpError(500,"Unsupported DATABASE_PROVIDER");
}
