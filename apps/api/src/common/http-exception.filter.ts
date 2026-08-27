import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { requestContext } from './request-context';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw = exception instanceof HttpException ? exception.getResponse() : null;
    const message = typeof raw === 'object' && raw && 'message' in raw ? (raw as any).message : exception instanceof Error ? exception.message : 'Internal error';
    const safeMessage = status >= 500 ? 'Internal server error' : message;
    if (status >= 500) console.error(JSON.stringify({ level: 'error', requestId: requestContext.getStore()?.requestId, path: request.path, error: exception instanceof Error ? exception.stack : String(exception) }));
    response.status(status).json({
      error: { code: status, message: safeMessage },
      requestId: requestContext.getStore()?.requestId,
    });
  }
}
