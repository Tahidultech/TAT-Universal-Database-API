import type { Env } from "./types";
import { route } from "./router";
import { json, HttpError, getTableAllowed } from "./utils";
import { issueJwt } from "./auth";

export default {
  async fetch(request:Request,env:Env):Promise<Response> {
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":env.ALLOWED_ORIGINS||"*","Access-Control-Allow-Headers":"Authorization, Content-Type, X-App-Token","Access-Control-Allow-Methods":"GET, POST, PATCH, DELETE, OPTIONS"}});
    try {
      const url=new URL(request.url);
      if(url.pathname==="/health"&&request.method==="GET")return json(request,env,{success:true,service:"TAT Universal Database API",provider:env.DATABASE_PROVIDER});
      if(url.pathname==="/api/v1/auth/token"&&request.method==="POST"){
        if(env.AUTH_MODE!=="api_token"||!env.API_TOKEN||request.headers.get("X-App-Token")!==env.API_TOKEN)throw new HttpError(401,"Unauthorized");
        const body=await request.json() as any;
        if(typeof body.subject!=="string"||!body.subject.trim())throw new HttpError(400,"subject required");
        const token=await issueJwt(body.subject,"client",env,3600);
        return json(request,env,{success:true,access_token:token,token_type:"Bearer",expires_in:3600});
      }
      const result=await route(request,env);
      return json(request,env,result.body,result.status);
    } catch(e) {
      const status=e instanceof HttpError?e.status:500;
      const message=e instanceof Error?e.message:"Internal server error";
      console.error("API error",status,message);
      return json(request,env,{success:false,error:message},status);
    }
  }
};
