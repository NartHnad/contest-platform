import type { Request } from 'express';
import { Role } from '../generated/prisma/client';
export interface AuthUser { id: string; email: string; displayName: string; role: Role; mfaEnabled: boolean; }
export interface AuthenticatedRequest extends Request { auth?: { user: AuthUser; sessionId: string; csrfHash: string }; }
