import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

@Injectable()
export class CryptoService {
  private readonly key: Buffer;
  constructor(config: ConfigService) { this.key = Buffer.from(config.getOrThrow<string>('APP_ENCRYPTION_KEY_BASE64'), 'base64'); }
  randomToken(bytes = 32) { return randomBytes(bytes).toString('base64url'); }
  sha256(input: string) { return createHash('sha256').update(input).digest('hex'); }
  safeEqualHex(a: string, b: string) {
    const aa = Buffer.from(a, 'hex'); const bb = Buffer.from(b, 'hex');
    return aa.length === bb.length && timingSafeEqual(aa, bb);
  }
  encrypt(plaintext: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv, tag, ciphertext].map((x) => x.toString('base64url')).join('.');
  }
  decrypt(value: string) {
    const [ivB64, tagB64, dataB64] = value.split('.');
    if (!ivB64 || !tagB64 || !dataB64) throw new Error('Invalid encrypted payload');
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivB64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8');
  }
}
