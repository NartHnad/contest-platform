import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common'; import { AuthGuard } from '../auth/auth.guard'; import { CsrfGuard } from '../auth/csrf.guard'; import type { AuthenticatedRequest } from '../auth/auth.types'; import { ZodPipe } from '../common/zod.pipe'; import { upsertSubmissionSchema } from './submissions.dto'; import { SubmissionsService } from './submissions.service';
@Controller('submissions') @UseGuards(AuthGuard)
export class SubmissionsController { constructor(private service: SubmissionsService) {}
  @Get('mine') mine(@Req() req: AuthenticatedRequest) { return this.service.mine(req.auth!.user.id).then(data => ({ data })); }
  @Get(':id') get(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.service.getOwned(req.auth!.user.id, id).then(data => ({ data })); }
  @Post() @UseGuards(CsrfGuard) save(@Req() req: AuthenticatedRequest, @Body(new ZodPipe(upsertSubmissionSchema)) body: any) { return this.service.saveVersion(req.auth!.user.id, body).then(data => ({ data })); }
  @Post(':id/finalize') @UseGuards(CsrfGuard) finalize(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.service.finalize(req.auth!.user.id, id).then(data => ({ data })); }
}
