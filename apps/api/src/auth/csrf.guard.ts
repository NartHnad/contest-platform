import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from './auth.types';
import { CryptoService } from '../security/crypto.service';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private crypto: CryptoService) {}
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    if (!req.auth) throw new ForbiddenException('Authentication context missing');
    const token = req.header('x-csrf-token');
    if (!token || !this.crypto.safeEqualHex(this.crypto.sha256(token), req.auth.csrfHash)) throw new ForbiddenException('Invalid CSRF token');
    return true;
  }
}
