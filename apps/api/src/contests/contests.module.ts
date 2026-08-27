import { Module } from '@nestjs/common'; import { ContestsController } from './contests.controller'; import { ContestsService } from './contests.service'; import { AuthModule } from '../auth/auth.module'; import { RolesGuard } from '../common/roles.guard';
@Module({ imports: [AuthModule], controllers: [ContestsController], providers: [ContestsService, RolesGuard] }) export class ContestsModule {}
