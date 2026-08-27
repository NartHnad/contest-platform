import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  constructor(private config: ConfigService) {}
  async sendPasswordReset(email: string, url: string) {
    if (!this.config.get<boolean>('SMTP_ENABLED')) {
      if (this.config.get<string>('NODE_ENV') !== 'production') { console.log(`[DEV PASSWORD RESET] ${email}: ${url}`); return; }
      throw new ServiceUnavailableException('Email service is not configured');
    }
    const transporter = nodemailer.createTransport({ host:this.config.getOrThrow<string>('SMTP_HOST'), port:this.config.get<number>('SMTP_PORT')??587, secure:this.config.get<boolean>('SMTP_SECURE')??false, auth:{user:this.config.getOrThrow<string>('SMTP_USER'),pass:this.config.getOrThrow<string>('SMTP_PASS')} });
    await transporter.sendMail({ from:this.config.getOrThrow<string>('SMTP_FROM'), to:email, subject:'Đặt lại mật khẩu', text:`Mở liên kết sau để đặt lại mật khẩu. Liên kết hết hạn sau 30 phút:\n${url}`, html:`<p>Mở liên kết sau để đặt lại mật khẩu. Liên kết hết hạn sau 30 phút:</p><p><a href="${url}">${url}</a></p>` });
  }
}
