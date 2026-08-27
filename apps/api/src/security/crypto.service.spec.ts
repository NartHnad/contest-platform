import { CryptoService } from './crypto.service';
describe('CryptoService',()=>{it('encrypts and decrypts',()=>{const cfg={getOrThrow:()=>Buffer.alloc(32,7).toString('base64')} as any;const c=new CryptoService(cfg);const x=c.encrypt('secret');expect(x).not.toContain('secret');expect(c.decrypt(x)).toBe('secret')});});
