import { z } from 'zod';
export const upsertSubmissionSchema = z.object({ contestId: z.string().min(1), title: z.string().min(3).max(200), content: z.string().min(1).max(100000) });
