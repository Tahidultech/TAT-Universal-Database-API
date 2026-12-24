import type { DatabaseAdapter, Env, FindOptions, Row, Filter } from "../types";
import { assertIdentifier, HttpError } from "../utils";

const ops: Record<string,string> = { eq:"eq", neq:"neq", gt:"gt", gte:"gte", lt:"lt", lte:"lte", like:"like", ilike:"ilike", is:"is", in:"in" };
export class SupabaseAdapter implements DatabaseAdapter {
  constructor(private env: Env) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) throw new HttpError(500, "Supabase credentials missing");
  }
  private async call(table: string, method: string, params: URLSearchParams, body?: unknown, prefer?: string) {
    assertIdentifier(table);
    const headers: Record<string,string> = {
      apikey: this.env.SUPABASE_SECRET_KEY!,
      Authorization: `Bearer ${this.env.SUPABASE_SECRET_KEY!}`,
      "Content-Type":"application/json"
    };
    if (prefer) headers.Prefer = prefer;
    const r = await fetch(`${this.env.SUPABASE_URL}/rest/v1/${table}?${params}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    if (!r.ok) throw new HttpError(r.status >= 400 && r.status < 500 ? 400 : 502, `Supabase error: ${text.slice(0,1000)}`);
    return text ? JSON.parse(text) : [];
  }
  private params(filters: Filter[]) {
    const p = new URLSearchParams({ select:"*" });
    for (const f of filters) {
      assertIdentifier(f.column);
      if (f.op === "in") p.set(f.column, `in.(${f.value})`);
      else p.set(f.column, `${ops[f.op]}.${f.value}`);
    }
    return p;
  }
  async findMany(table:string,o:FindOptions) {
    const p=this.params(o.filters); p.set("limit",String(o.limit)); p.set("offset",String(o.offset));
    if(o.orderBy){assertIdentifier(o.orderBy);p.set("order",`${o.orderBy}.${o.orderDirection}`);}
    return {data:await this.call(table,"GET",p)};
  }
  async findById(table:string,id:string) {
    const p=this.params([{column:"id",op:"eq",value:id}]);p.set("limit","1");
    const rows=await this.call(table,"GET",p);return rows[0]??null;
  }
  async insert(table:string,rows:Row[]) {
    return this.call(table,"POST",new URLSearchParams({select:"*"}),rows,"return=representation");
  }
  async update(table:string,id:string,data:Row) {
    const p=this.params([{column:"id",op:"eq",value:id}]);
    return this.call(table,"PATCH",p,data,"return=representation");
  }
  async delete(table:string,id:string) {
    const p=this.params([{column:"id",op:"eq",value:id}]);
    return this.call(table,"DELETE",p,undefined,"return=representation");
  }
  async count(table:string,filters:Filter[]) {
    const p=this.params(filters);p.set("select","*");
    const headers={apikey:this.env.SUPABASE_SECRET_KEY!,Authorization:`Bearer ${this.env.SUPABASE_SECRET_KEY!}`,Prefer:"count=exact",Range:"0-0"};
    const r=await fetch(`${this.env.SUPABASE_URL}/rest/v1/${table}?${p}`,{headers});
    if(!r.ok)throw new HttpError(502,"Supabase count failed");
    const range=r.headers.get("content-range");return Number(range?.split("/")[1]||0);
  }
}
