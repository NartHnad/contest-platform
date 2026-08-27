import { Global, Module } from '@nestjs/common';
import { CryptoService } from './crypto.service';
import { TurnstileService } from './turnstile.service';
@Global()
@Module({ providers: [CryptoService, TurnstileService], exports: [CryptoService, TurnstileService] })
export class SecurityModule {}
