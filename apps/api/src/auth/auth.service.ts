import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import { generateSecret, generateURI, verify } from 'otplib';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../security/crypto.service';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../email/email.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private crypto: CryptoService, private config: ConfigService, private audit: AuditService, private email: EmailService) {}
  async register(input: { email: string; displayName: string; password: string }) {
    const exists = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (exists) throw new ConflictException('Email is already registered');
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 });
    const user = await this.prisma.user.create({ data: { email: input.email, displayName: input.displayName, passwordHash } });
    await this.audit.write({ actorId: user.id, action: 'USER_REGISTERED', resourceType: 'user', resourceId: user.id });
    return user;
  }
  async verifyCredentials(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.active || !(await argon2.verify(user.passwordHash, password))) throw new UnauthorizedException('Invalid credentials');
    return user;
  }
  async verifyMfa(user: { mfaEnabled: boolean; mfaSecretEncrypted: string | null }, code?: string) {
    if (!user.mfaEnabled) return true;
    if (!code || !user.mfaSecretEncrypted) throw new UnauthorizedException('MFA code required');
    const secret = this.crypto.decrypt(user.mfaSecretEncrypted);
    const result = await verify({ secret, token: code });
    if (!result.valid) throw new UnauthorizedException('Invalid MFA code');
    return true;
  }
  async createSession(userId: string, ip?: string, userAgent?: string) {
    const rawToken = this.crypto.randomToken(32);
    const csrf = this.crypto.randomToken(24);
    const hours = this.config.get<number>('SESSION_TTL_HOURS') ?? 24;
    const session = await this.prisma.session.create({ data: {
      userId, tokenHash: this.crypto.sha256(rawToken), csrfHash: this.crypto.sha256(csrf), ip, userAgent: userAgent?.slice(0, 500), expiresAt: new Date(Date.now() + hours * 3600_000)
    }});
    return { rawToken, csrf, session };
  }
  async revokeSession(sessionId: string) { await this.prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined); }
  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.active) return { ok: true };
    await this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    const raw = this.crypto.randomToken(32);
    await this.prisma.passwordResetToken.create({ data: { userId:user.id, tokenHash:this.crypto.sha256(raw), expiresAt:new Date(Date.now()+30*60_000) } });
    const url = `${this.config.getOrThrow<string>('APP_URL')}/reset-password?token=${encodeURIComponent(raw)}`;
    try { await this.email.sendPasswordReset(user.email, url); } catch (error) { console.error('Password reset email failed', error instanceof Error ? error.message : String(error)); }
    await this.audit.write({ actorId:user.id, action:'PASSWORD_RESET_REQUESTED', resourceType:'user', resourceId:user.id });
    return this.config.get<string>('NODE_ENV')==='production'?{ok:true}:{ok:true,developmentResetUrl:url};
  }
  async resetPassword(rawToken:string,password:string){
    const row=await this.prisma.passwordResetToken.findUnique({where:{tokenHash:this.crypto.sha256(rawToken)},include:{user:true}});
    if(!row||row.usedAt||row.expiresAt<=new Date()||!row.user.active) throw new UnauthorizedException('Reset token is invalid or expired');
    const passwordHash=await argon2.hash(password,{type:argon2.argon2id,memoryCost:65536,timeCost:3,parallelism:1});
    await this.prisma.$transaction(async tx=>{await tx.user.update({where:{id:row.userId},data:{passwordHash}});await tx.passwordResetToken.update({where:{id:row.id},data:{usedAt:new Date()}});await tx.session.deleteMany({where:{userId:row.userId}})});
    await this.audit.write({actorId:row.userId,action:'PASSWORD_RESET_COMPLETED',resourceType:'user',resourceId:row.userId}); return {ok:true};
  }
  async changePassword(userId:string,currentPassword:string,newPassword:string){const u=await this.prisma.user.findUniqueOrThrow({where:{id:userId}});if(!(await argon2.verify(u.passwordHash,currentPassword)))throw new UnauthorizedException('Current password is incorrect');const passwordHash=await argon2.hash(newPassword,{type:argon2.argon2id,memoryCost:65536,timeCost:3,parallelism:1});await this.prisma.$transaction(async tx=>{await tx.user.update({where:{id:userId},data:{passwordHash}});await tx.session.deleteMany({where:{userId}})});await this.audit.write({actorId:userId,action:'PASSWORD_CHANGED',resourceType:'user',resourceId:userId});return{ok:true};}

  async setupMfa(userId: string, email: string) {
    const current = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (current.mfaEnabled) throw new ConflictException('MFA is already enabled');
    const secret = generateSecret();
    const encrypted = this.crypto.encrypt(secret);
    await this.prisma.user.update({ where: { id: userId }, data: { mfaSecretEncrypted: encrypted, mfaEnabled: false } });
    const uri = generateURI({ issuer: this.config.get<string>('APP_NAME') ?? 'Contest Platform', label: email, secret });
    return { secret, otpauthUri: uri };
  }
  async enableMfa(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.mfaSecretEncrypted) throw new UnauthorizedException('MFA setup is not initialized');
    const secret = this.crypto.decrypt(user.mfaSecretEncrypted);
    const result = await verify({ secret, token: code });
    if (!result.valid) throw new UnauthorizedException('Invalid MFA code');
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
    await this.audit.write({ actorId: userId, action: 'MFA_ENABLED', resourceType: 'user', resourceId: userId });
    return { enabled: true };
  }
}
