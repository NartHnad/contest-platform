import { z } from 'zod';
export const presignSchema = z.object({ submissionId: z.string().min(1), originalName: z.string().min(1).max(255), mimeType: z.enum(['application/pdf','image/png','image/jpeg','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/zip']), sizeBytes: z.number().int().positive() });
export const completeFileSchema = z.object({ fileId: z.string(), sha256: z.string().regex(/^[a-f0-9]{64}$/).optional() });
