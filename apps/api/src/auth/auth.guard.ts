import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../security/crypto.service';
import type { AuthenticatedRequest } from './auth.types';
import { requestContext } from '../common/request-context';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private prisma: PrismaService, private crypto: CryptoService, private config: ConfigService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieName = this.config.get<string>('SESSION_COOKIE_NAME') ?? 'contest_session';
    const token = req.cookies?.[cookieName];
    if (!token) throw new UnauthorizedException('Authentication required');
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: this.crypto.sha256(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date() || !session.user.active) throw new UnauthorizedException('Session expired');
    req.auth = { sessionId: session.id, csrfHash: session.csrfHash, user: { id: session.user.id, email: session.user.email, displayName: session.user.displayName, role: session.user.role, mfaEnabled: session.user.mfaEnabled } };
    const store = requestContext.getStore(); if (store) store.actorId = session.user.id;
    void this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    return true;
  }
}
