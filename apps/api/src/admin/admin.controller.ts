import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CsrfGuard } from '../auth/csrf.guard';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { Role } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ZodPipe } from '../common/zod.pipe';
import { activeSchema, changeRoleSchema } from './admin.dto';

@Controller('admin')
@UseGuards(AuthGuard, CsrfGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class AdminController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  @Get('users')
  async users() {
    const data = await this.prisma.user.findMany({
      select: { id: true, email: true, displayName: true, role: true, active: true, mfaEnabled: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return { data };
  }

  @Get('audit')
  async events() {
    return { data: await this.prisma.auditEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }) };
  }

  @Get('submissions')
  async submissions() {
    return {
      data: await this.prisma.submission.findMany({
        where: { status: 'FINALIZED' },
        include: {
          user: { select: { id: true, displayName: true } },
          contest: { select: { id: true, title: true } },
          judgeAssignments: { include: { judge: { select: { id: true, displayName: true, email: true } } } },
        },
        orderBy: { finalizedAt: 'desc' },
        take: 200,
      }),
    };
  }

  @Patch('users/:id/role')
  @Roles(Role.SUPER_ADMIN)
  async role(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodPipe(changeRoleSchema)) body: any,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('User not found');

    if (target.role === Role.SUPER_ADMIN && body.role !== Role.SUPER_ADMIN) {
      const activeSuperAdmins = await this.prisma.user.count({ where: { role: Role.SUPER_ADMIN, active: true } });
      if (target.active && activeSuperAdmins <= 1) {
        throw new BadRequestException('Cannot demote the last active SUPER_ADMIN');
      }
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id }, data: { role: body.role } });
      // Re-authenticate after any privilege boundary change.
      await tx.session.deleteMany({ where: { userId: id } });
      return updated;
    });
    await this.audit.write({
      actorId: req.auth!.user.id,
      action: 'ROLE_CHANGED',
      resourceType: 'user',
      resourceId: id,
      metadata: { from: target.role, to: body.role },
    });
    return { data: { id: user.id, role: user.role } };
  }

  @Patch('users/:id/active')
  async active(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodPipe(activeSchema)) body: any,
  ) {
    const actor = req.auth!.user;
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('User not found');
    if (!body.active && actor.id === id) throw new BadRequestException('You cannot disable your own account');
    if (target.role === Role.SUPER_ADMIN && actor.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can change a SUPER_ADMIN account');
    }
    if (!body.active && target.role === Role.SUPER_ADMIN) {
      const activeSuperAdmins = await this.prisma.user.count({ where: { role: Role.SUPER_ADMIN, active: true } });
      if (target.active && activeSuperAdmins <= 1) {
        throw new BadRequestException('Cannot disable the last active SUPER_ADMIN');
      }
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id }, data: { active: body.active } });
      if (!body.active) await tx.session.deleteMany({ where: { userId: id } });
      return updated;
    });
    await this.audit.write({
      actorId: actor.id,
      action: body.active ? 'USER_ENABLED' : 'USER_DISABLED',
      resourceType: 'user',
      resourceId: id,
    });
    return { data: { id: user.id, active: user.active } };
  }

  @Patch('users/:id/reset-mfa')
  @Roles(Role.SUPER_ADMIN)
  async resetMfa(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    if (req.auth!.user.id === id) {
      throw new BadRequestException('Use another SUPER_ADMIN for privileged MFA recovery');
    }
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('User not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { mfaEnabled: false, mfaSecretEncrypted: null } });
      await tx.session.deleteMany({ where: { userId: id } });
    });
    await this.audit.write({
      actorId: req.auth!.user.id,
      action: 'MFA_RESET_BY_SUPER_ADMIN',
      resourceType: 'user',
      resourceId: id,
    });
    return { data: { id, mfaEnabled: false, sessionsRevoked: true } };
  }
}
