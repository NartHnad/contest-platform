import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requestContext } from '../common/request-context';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}
  async write(input: { actorId?: string; action: string; resourceType: string; resourceId?: string; metadata?: Record<string, unknown> }) {
    const ctx = requestContext.getStore();
    await this.prisma.auditEvent.create({ data: { ...input, metadata: input.metadata as any, requestId: ctx?.requestId, ip: ctx?.ip } });
  }
}
