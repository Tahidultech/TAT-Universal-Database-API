import mysql from "mysql2/promise";
import type { DatabaseAdapter, Env, FindOptions, Row, Filter } from "../types";
import { assertIdentifier, HttpError } from "../utils";

const operators: Record<string,string> = { eq:"=", neq:"<>", gt:">", gte:">=", lt:"<", lte:"<=", like:"LIKE", is:"IS" };
export class MySqlAdapter implements DatabaseAdapter {
  constructor(private env: Env) {
    if (!env.MYSQL) throw new HttpError(500,"Cloudflare Hyperdrive MYSQL binding is missing");
  }
  private async conn() {
    const h=this.env.MYSQL!;
    return mysql.createConnection({host:h.host,user:h.user,password:h.password,database:h.database,port:h.port,disableEval:true});
  }
  private where(filters:Filter[], values:unknown[]) {
    if(!filters.length)return "";
    return " WHERE "+filters.map(f=>{
      const col="`"+assertIdentifier(f.column)+"`";
      if(f.op==="in"){
        const vals=f.value.split(",");if(!vals.length)throw new HttpError(400,"Empty IN filter");
        values.push(...vals);return `${col} IN (${vals.map(()=>"?").join(",")})`;
      }
      const op=operators[f.op];if(!op)throw new HttpError(400,"Unsupported filter operator");
      values.push(f.value);return `${col} ${op} ?`;
    }).join(" AND ");
  }
  async findMany(table:string,o:FindOptions) {
    const c=await this.conn();try{
      const values:unknown[]=[];let sql=`SELECT * FROM \`${assertIdentifier(table)}\``+this.where(o.filters,values);
      if(o.orderBy)sql+=` ORDER BY \`${assertIdentifier(o.orderBy)}\` ${o.orderDirection.toUpperCase()}`;
      sql+=" LIMIT ? OFFSET ?";values.push(o.limit,o.offset);
      const [rows]=await c.execute(sql,values);return {data:rows as Row[]};
    }finally{await c.end();}
  }
  async findById(table:string,id:string) {
    const c=await this.conn();try{const [rows]=await c.execute(`SELECT * FROM \`${assertIdentifier(table)}\` WHERE id=? LIMIT 1`,[id]);return (rows as Row[])[0]??null;}finally{await c.end();}
  }
  async insert(table:string,rows:Row[]) {
    if(!rows.length)return [];
    const keys=Object.keys(rows[0]);if(!keys.length)throw new HttpError(400,"Empty data");
    if(rows.some(r=>Object.keys(r).sort().join("|")!==[...keys].sort().join("|")))throw new HttpError(400,"Bulk rows must have identical columns");
    const c=await this.conn();try{
      const cols=keys.map(k=>`\`${assertIdentifier(k)}\``).join(",");
      const tuple=`(${keys.map(()=>"?").join(",")})`;
      const vals=rows.flatMap(r=>keys.map(k=>r[k]));
      const [result]:any=await c.execute(`INSERT INTO \`${assertIdentifier(table)}\` (${cols}) VALUES ${rows.map(()=>tuple).join(",")}`,vals);
      const [created]=await c.execute(`SELECT * FROM \`${assertIdentifier(table)}\` WHERE id >= ? ORDER BY id ASC LIMIT ?`,[result.insertId,rows.length]);
      return created as Row[];
    }finally{await c.end();}
  }
  async update(table:string,id:string,data:Row) {
    const keys=Object.keys(data);if(!keys.length)throw new HttpError(400,"Empty update");
    const c=await this.conn();try{
      const set=keys.map(k=>`\`${assertIdentifier(k)}\`=?`).join(",");
      await c.execute(`UPDATE \`${assertIdentifier(table)}\` SET ${set} WHERE id=?`,[...keys.map(k=>data[k]),id]);
      const [rows]=await c.execute(`SELECT * FROM \`${assertIdentifier(table)}\` WHERE id=? LIMIT 1`,[id]);return rows as Row[];
    }finally{await c.end();}
  }
  async delete(table:string,id:string) {
    const c=await this.conn();try{
      const [rows]=await c.execute(`SELECT * FROM \`${assertIdentifier(table)}\` WHERE id=? LIMIT 1`,[id]);
      await c.execute(`DELETE FROM \`${assertIdentifier(table)}\` WHERE id=?`,[id]);return rows as Row[];
    }finally{await c.end();}
  }
  async count(table:string,filters:Filter[]) {
    const c=await this.conn();try{const values:unknown[]=[];const sql=`SELECT COUNT(*) AS total FROM \`${assertIdentifier(table)}\``+this.where(filters,values);const [rows]:any=await c.execute(sql,values);return Number(rows[0].total);}finally{await c.end();}
  }
}
