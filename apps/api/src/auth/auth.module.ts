import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { CsrfGuard } from './csrf.guard';
@Module({ controllers: [AuthController], providers: [AuthService, AuthGuard, CsrfGuard], exports: [AuthGuard, CsrfGuard] })
export class AuthModule {}
