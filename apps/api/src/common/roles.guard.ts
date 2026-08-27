import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../generated/prisma/client';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { ROLES_KEY } from './roles.decorator';

const MFA_REQUIRED_ROLES = new Set<Role>([Role.JUDGE, Role.ADMIN, Role.SUPER_ADMIN]);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required?.length) return true;
    const user = ctx.switchToHttp().getRequest<AuthenticatedRequest>().auth?.user;
    if (!user || !required.includes(user.role)) throw new ForbiddenException('Insufficient permission');
    if (MFA_REQUIRED_ROLES.has(user.role) && !user.mfaEnabled) throw new ForbiddenException('MFA must be enabled for privileged access');
    return true;
  }
}
