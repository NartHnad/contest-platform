import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContextValue {
  requestId: string;
  actorId?: string;
  ip?: string;
}

export const requestContext = new AsyncLocalStorage<RequestContextValue>();
