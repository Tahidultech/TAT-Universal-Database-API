import type { Env, DatabaseAdapter, Row } from "./types";
import { createAdapter } from "./factory";
import { verifyAuth } from "./auth";
import { assertIdentifier, getTableAllowed, HttpError, parseBodyObject, parseFilters, parseLimit, parseOffset, parseOrder } from "./utils";

export async function route(request:Request,env:Env):Promise<{status:number;body:unknown}> {
  await verifyAuth(request,env);
  const url=new URL(request.url);
  const parts=url.pathname.split("/").filter(Boolean);
  if(parts[0]!=="api"||parts[1]!=="v1"||parts[2]!=="db"||!parts[3])throw new HttpError(404,"Route not found");
  const table=assertIdentifier(parts[3]);
  const id=parts[4];
  if(parts.length>5)throw new HttpError(404,"Route not found");
  if(!getTableAllowed(env,table,request.method))throw new HttpError(403,"Table or operation not allowed");
  const db=createAdapter(env);
  if(request.method==="GET"&&!id){
    const options={filters:parseFilters(url),limit:parseLimit(url,env),offset:parseOffset(url),...parseOrder(url)};
    const result=await db.findMany(table,options);
    return {status:200,body:{success:true,data:result.data,pagination:{limit:options.limit,offset:options.offset}}};
  }
  if(request.method==="GET"&&id){
    const data=await db.findById(table,id);if(!data)throw new HttpError(404,"Record not found");
    return {status:200,body:{success:true,data}};
  }
  if(request.method==="POST"&&!id){
    const body=parseBodyObject(await request.json());
    const raw=body.data;
    const rows=Array.isArray(raw)?raw.map(parseBodyObject):[parseBodyObject(raw)];
    const max=Number(env.MAX_BULK_ROWS||100);
    if(!rows.length||rows.length>max)throw new HttpError(400,`Rows must be between 1 and ${max}`);
    const data=await db.insert(table,rows);return {status:201,body:{success:true,data}};
  }
  if(request.method==="PATCH"&&id){
    const body=parseBodyObject(await request.json());const data=parseBodyObject(body.data);
    const result=await db.update(table,id,data);if(!result.length)throw new HttpError(404,"Record not found");
    return {status:200,body:{success:true,data:result[0]}};
  }
  if(request.method==="DELETE"&&id){
    const data=await db.delete(table,id);if(!data.length)throw new HttpError(404,"Record not found");
    return {status:200,body:{success:true,data:data[0]}};
  }
  if(request.method==="POST"&&parts[4]==="count"){
    const body=parseBodyObject(await request.json());const filters=parseFilters(url);
    return {status:200,body:{success:true,count:await db.count(table,filters)}};
  }
  throw new HttpError(405,"Method not allowed");
}
