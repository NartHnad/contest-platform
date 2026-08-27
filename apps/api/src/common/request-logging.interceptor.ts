import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { finalize, Observable } from 'rxjs';
import { requestContext } from './request-context';

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  intercept(context:ExecutionContext,next:CallHandler):Observable<unknown>{
    const req=context.switchToHttp().getRequest<Request>(); const res=context.switchToHttp().getResponse<Response>(); const started=Date.now();
    return next.handle().pipe(finalize(()=>{const ctx=requestContext.getStore();console.log(JSON.stringify({level:'info',type:'http_request',requestId:ctx?.requestId,actorId:ctx?.actorId,ip:ctx?.ip,method:req.method,path:req.path,status:res.statusCode,durationMs:Date.now()-started}));}));
  }
}
