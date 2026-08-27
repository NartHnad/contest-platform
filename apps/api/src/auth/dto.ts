import { z } from 'zod';
export const registerSchema = z.object({
  email: z.string().email().max(254).transform((v) => v.toLowerCase()),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(12).max(128),
  turnstileToken: z.string().optional(),
});
export const loginSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
  mfaCode: z.string().regex(/^\d{6}$/).optional(),
  turnstileToken: z.string().optional(),
});
export const mfaCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

export const forgotPasswordSchema=z.object({email:z.string().email().transform(v=>v.toLowerCase()),turnstileToken:z.string().optional()});
export const resetPasswordSchema=z.object({token:z.string().min(20).max(300),password:z.string().min(12).max(128),turnstileToken:z.string().optional()});
export const changePasswordSchema=z.object({currentPassword:z.string().min(1).max(128),newPassword:z.string().min(12).max(128)});
