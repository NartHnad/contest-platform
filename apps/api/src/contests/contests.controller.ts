import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard'; import { CsrfGuard } from '../auth/csrf.guard'; import type { AuthenticatedRequest } from '../auth/auth.types';
import { Roles } from '../common/roles.decorator'; import { RolesGuard } from '../common/roles.guard'; import { Role } from '../generated/prisma/client'; import { ZodPipe } from '../common/zod.pipe';
import { contestCreateSchema, contestUpdateSchema } from './contests.dto'; import { ContestsService } from './contests.service';
@Controller('contests')
export class ContestsController {
  constructor(private service: ContestsService) {}
  @Get() list() { return this.service.listPublic().then(data => ({ data })); }
  @Get('admin/all') @UseGuards(AuthGuard, RolesGuard) @Roles(Role.ADMIN, Role.SUPER_ADMIN) all() { return this.service.listAll().then(data => ({ data })); }
  @Get(':slug') get(@Param('slug') slug: string) { return this.service.getPublic(slug).then(data => ({ data })); }
  @Post() @UseGuards(AuthGuard, CsrfGuard, RolesGuard) @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Req() req: AuthenticatedRequest, @Body(new ZodPipe(contestCreateSchema)) body: any) { return this.service.create(req.auth!.user.id, body).then(data => ({ data })); }
  @Patch(':id') @UseGuards(AuthGuard, CsrfGuard, RolesGuard) @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body(new ZodPipe(contestUpdateSchema)) body: any) { return this.service.update(req.auth!.user.id, id, body).then(data => ({ data })); }
  @Post(':id/publish') @UseGuards(AuthGuard, CsrfGuard, RolesGuard) @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  publish(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.service.publish(req.auth!.user.id, id).then(data => ({ data })); }
  @Post(':id/publish-results') @UseGuards(AuthGuard, CsrfGuard, RolesGuard) @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  publishResults(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.service.publishResults(req.auth!.user.id, id).then(data => ({ data })); }
  @Post(':id/register') @UseGuards(AuthGuard, CsrfGuard)
  register(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.service.register(req.auth!.user.id, id).then(data => ({ data })); }
}
