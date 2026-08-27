import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TurnstileService {
  constructor(private readonly config: ConfigService) {}
  async verify(token: string | undefined, remoteIp?: string, expectedAction?: string) {
    if (!this.config.get<boolean>('TURNSTILE_ENABLED')) return true;
    if (!token) throw new BadRequestException('Bot verification is required');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ secret: this.config.getOrThrow<string>('TURNSTILE_SECRET_KEY'), response: token, remoteip: remoteIp }),
        signal: controller.signal,
      });
      if (!response.ok) throw new ServiceUnavailableException('Bot verification service unavailable');
      const result = await response.json() as { success: boolean; action?: string; hostname?: string; ['error-codes']?: string[] };
      if (!result.success) throw new BadRequestException('Bot verification failed');
      if (expectedAction && result.action !== expectedAction) throw new BadRequestException('Bot verification action mismatch');
      const hostname=this.config.get<string>('TURNSTILE_HOSTNAME'); if(hostname && result.hostname !== hostname) throw new BadRequestException('Bot verification hostname mismatch');
      return true;
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Bot verification service unavailable');
    } finally { clearTimeout(timeout); }
  }
}
