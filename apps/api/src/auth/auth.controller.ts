import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { CsrfGuard } from './csrf.guard';
import { changePasswordSchema, forgotPasswordSchema, loginSchema, mfaCodeSchema, registerSchema, resetPasswordSchema } from './dto';
import { ZodPipe } from '../common/zod.pipe';
import { TurnstileService } from '../security/turnstile.service';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService, private turnstile: TurnstileService, private config: ConfigService, private audit: AuditService) {}
  private setSessionCookies(res: Response, rawToken: string, csrf: string) {
    const prod = this.config.get<string>('NODE_ENV') === 'production';
    const cookieName = this.config.get<string>('SESSION_COOKIE_NAME') ?? 'contest_session';
    const maxAge = (this.config.get<number>('SESSION_TTL_HOURS') ?? 24) * 3600_000;
    res.cookie(cookieName, rawToken, { httpOnly: true, secure: prod, sameSite: 'lax', path: '/', maxAge });
    res.cookie('XSRF-TOKEN', csrf, { httpOnly: false, secure: prod, sameSite: 'lax', path: '/', maxAge });
  }
  @Post('register') @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body(new ZodPipe(registerSchema)) body: any, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.turnstile.verify(body.turnstileToken, req.ip, 'register');
    const user = await this.auth.register(body);
    const session = await this.auth.createSession(user.id, req.ip, req.get('user-agent'));
    this.setSessionCookies(res, session.rawToken, session.csrf);
    return { data: { id: user.id, email: user.email, displayName: user.displayName, role: user.role } };
  }
  @Post('login') @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body(new ZodPipe(loginSchema)) body: any, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.turnstile.verify(body.turnstileToken, req.ip, 'login');
    const user = await this.auth.verifyCredentials(body.email, body.password);
    await this.auth.verifyMfa(user, body.mfaCode);
    const session = await this.auth.createSession(user.id, req.ip, req.get('user-agent'));
    this.setSessionCookies(res, session.rawToken, session.csrf);
    await this.audit.write({ actorId: user.id, action: 'LOGIN_SUCCEEDED', resourceType: 'session', resourceId: session.session.id });
    return { data: { id: user.id, email: user.email, displayName: user.displayName, role: user.role, mfaEnabled: user.mfaEnabled } };
  }
  @Post('forgot-password') @Throttle({ default: { limit: 5, ttl: 3600_000 } })
  async forgot(@Body(new ZodPipe(forgotPasswordSchema)) body:any,@Req()req:Request){await this.turnstile.verify(body.turnstileToken,req.ip,'forgot_password');return {data:await this.auth.requestPasswordReset(body.email)}}
  @Post('reset-password') @Throttle({ default: { limit: 10, ttl: 3600_000 } })
  async reset(@Body(new ZodPipe(resetPasswordSchema)) body:any,@Req()req:Request){await this.turnstile.verify(body.turnstileToken,req.ip,'reset_password');return {data:await this.auth.resetPassword(body.token,body.password)}}
  @Get('me') @UseGuards(AuthGuard)
  me(@Req() req: AuthenticatedRequest) { return { data: req.auth!.user }; }
  @Post('change-password') @UseGuards(AuthGuard,CsrfGuard)
  async changePassword(@Req()req:AuthenticatedRequest,@Body(new ZodPipe(changePasswordSchema))body:any,@Res({passthrough:true})res:Response){await this.auth.changePassword(req.auth!.user.id,body.currentPassword,body.newPassword);res.clearCookie(this.config.get<string>('SESSION_COOKIE_NAME')??'contest_session',{path:'/'});res.clearCookie('XSRF-TOKEN',{path:'/'});return{data:{ok:true}}}
  @Post('logout') @UseGuards(AuthGuard, CsrfGuard)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.revokeSession(req.auth!.sessionId);
    res.clearCookie(this.config.get<string>('SESSION_COOKIE_NAME') ?? 'contest_session', { path: '/' });
    res.clearCookie('XSRF-TOKEN', { path: '/' });
    return { data: { ok: true } };
  }
  @Post('mfa/setup') @UseGuards(AuthGuard, CsrfGuard)
  async setupMfa(@Req() req: AuthenticatedRequest) { return { data: await this.auth.setupMfa(req.auth!.user.id, req.auth!.user.email) }; }
  @Post('mfa/enable') @UseGuards(AuthGuard, CsrfGuard)
  async enableMfa(@Req() req: AuthenticatedRequest, @Body(new ZodPipe(mfaCodeSchema)) body: any) { return { data: await this.auth.enableMfa(req.auth!.user.id, body.code) }; }
}
