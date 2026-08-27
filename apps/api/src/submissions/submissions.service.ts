import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto'; import { PrismaService } from '../prisma/prisma.service'; import { AuditService } from '../audit/audit.service'; import { ContestStatus, SubmissionStatus } from '../generated/prisma/client';
@Injectable()
export class SubmissionsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  mine(userId: string) { return this.prisma.submission.findMany({ where: { userId }, include: { contest: true, versions: { orderBy: { version: 'desc' }, take: 1 }, files: true }, orderBy: { updatedAt: 'desc' } }); }
  async getOwned(userId: string, id: string) { const s = await this.prisma.submission.findUnique({ where: { id }, include: { contest: true, versions: { orderBy: { version: 'desc' } }, files: true } }); if (!s) throw new NotFoundException(); if (s.userId !== userId) throw new ForbiddenException(); return s; }
  async saveVersion(userId: string, input: { contestId: string; title: string; content: string }) {
    const contest = await this.prisma.contest.findUnique({ where: { id: input.contestId } }); if (!contest || contest.status !== ContestStatus.PUBLISHED) throw new NotFoundException('Contest not available');
    const now = new Date(); if (now < contest.submissionOpen || now > contest.submissionClose) throw new BadRequestException('Submission window is closed');
    const registered = await this.prisma.registration.findUnique({ where: { userId_contestId: { userId, contestId: input.contestId } } }); if (!registered) throw new ForbiddenException('Register for the contest first');
    const hash = createHash('sha256').update(JSON.stringify({title:input.title,content:input.content})).digest('hex');
    const result = await this.prisma.$transaction(async tx => {
      let submission = await tx.submission.findUnique({ where: { userId_contestId: { userId, contestId: input.contestId } } });
      if (submission?.status === SubmissionStatus.FINALIZED) throw new BadRequestException('Submission is finalized');
      if (!submission) submission = await tx.submission.create({ data: { userId, contestId: input.contestId } });
      const version = submission.currentVersion + 1;
      const v = await tx.submissionVersion.create({ data: { submissionId: submission.id, version, title: input.title, content: input.content, contentHash: hash } });
      submission = await tx.submission.update({ where: { id: submission.id }, data: { currentVersion: version } });
      return { submission, version: v };
    });
    await this.audit.write({ actorId: userId, action: 'SUBMISSION_VERSION_CREATED', resourceType: 'submission', resourceId: result.submission.id, metadata: { version: result.version.version, contentHash: hash } });
    return result;
  }
  async finalize(userId: string, id: string) {
    const s = await this.prisma.submission.findUnique({ where: { id }, include: { contest: true } }); if (!s) throw new NotFoundException(); if (s.userId !== userId) throw new ForbiddenException();
    if (s.currentVersion < 1) throw new BadRequestException('Create a submission version first'); if (new Date() > s.contest.submissionClose) throw new BadRequestException('Submission deadline has passed');
    const pendingFiles = await this.prisma.submissionFile.count({ where: { submissionId: id, status: 'PENDING' } }); if (pendingFiles > 0) throw new BadRequestException('Wait for pending file uploads to complete');
    const updated = await this.prisma.submission.update({ where: { id }, data: { status: SubmissionStatus.FINALIZED, finalizedAt: new Date() } });
    await this.audit.write({ actorId: userId, action: 'SUBMISSION_FINALIZED', resourceType: 'submission', resourceId: id, metadata: { version: s.currentVersion } }); return updated;
  }
}
