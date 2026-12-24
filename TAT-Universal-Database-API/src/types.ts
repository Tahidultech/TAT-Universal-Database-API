export interface Env {
  DATABASE_PROVIDER: "supabase" | "mysql";
  AUTH_MODE: "api_token" | "jwt";
  ALLOWED_ORIGINS?: string;
  MAX_PAGE_SIZE?: string;
  MAX_BULK_ROWS?: string;
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  API_TOKEN?: string;
  JWT_SECRET?: string;
  MYSQL?: Hyperdrive;
  MYSQL_DATABASE_URL?: string;
}
export type Row = Record<string, unknown>;
export interface DbResult<T> { data: T; count?: number }
export interface Filter { column: string; op: string; value: string }
export interface FindOptions {
  filters: Filter[];
  limit: number;
  offset: number;
  orderBy?: string;
  orderDirection: "asc" | "desc";
  columns?: string[];
}
export interface DatabaseAdapter {
  findMany(table: string, options: FindOptions): Promise<DbResult<Row[]>>;
  findById(table: string, id: string): Promise<Row | null>;
  insert(table: string, rows: Row[]): Promise<Row[]>;
  update(table: string, id: string, data: Row): Promise<Row[]>;
  delete(table: string, id: string): Promise<Row[]>;
  count(table: string, filters: Filter[]): Promise<number>;
}
