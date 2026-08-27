import { z } from 'zod';
const contestBaseSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,60}$/),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(10000),
  registrationOpen: z.coerce.date(), registrationClose: z.coerce.date(),
  submissionOpen: z.coerce.date(), submissionClose: z.coerce.date(),
});
export const contestCreateSchema=contestBaseSchema.refine(v=>v.registrationOpen<v.registrationClose&&v.submissionOpen<v.submissionClose,{message:'Invalid contest date range'});
export const contestUpdateSchema=contestBaseSchema.partial();
