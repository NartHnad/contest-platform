import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Role, SubmissionStatus } from '../generated/prisma/client';

const JUDGE_CAPABLE_ROLES = new Set<Role>([Role.JUDGE, Role.ADMIN, Role.SUPER_ADMIN]);

@Injectable()
export class JudgingService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  assignments(judgeId: string) {
    return this.prisma.judgeAssignment.findMany({
      where: { judgeId },
      include: {
        submission: {
          include: {
            contest: true,
            versions: { orderBy: { version: 'desc' }, take: 1 },
            files: true,
          },
        },
      },
    });
  }

  async assign(actorId: string, judgeId: string, submissionId: string) {
    const judge = await this.prisma.user.findUnique({ where: { id: judgeId } });
    if (!judge || !JUDGE_CAPABLE_ROLES.has(judge.role)) {
      throw new ForbiddenException('User is not a judge');
    }
    const assignment = await this.prisma.judgeAssignment.upsert({
      where: { judgeId_submissionId: { judgeId, submissionId } },
      update: {},
      create: { judgeId, submissionId },
    });
    await this.audit.write({
      actorId,
      action: 'JUDGE_ASSIGNED',
      resourceType: 'submission',
      resourceId: submissionId,
      metadata: { judgeId },
    });
    return assignment;
  }

  async score(judgeId: string, submissionId: string, input: any) {
    const assigned = await this.prisma.judgeAssignment.findUnique({
      where: { judgeId_submissionId: { judgeId, submissionId } },
      include: { submission: true },
    });
    if (!assigned) throw new ForbiddenException('Submission is not assigned to this judge');
    if (assigned.submission.status !== SubmissionStatus.FINALIZED) {
      throw new ForbiddenException('Submission is not final');
    }

    const existing = await this.prisma.score.findUnique({
      where: { judgeId_submissionId: { judgeId, submissionId } },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      const score = existing
        ? await tx.score.update({
            where: { id: existing.id },
            data: { value: input.value, comment: input.comment },
          })
        : await tx.score.create({
            data: { judgeId, submissionId, value: input.value, comment: input.comment },
          });
      await tx.scoreEvent.create({
        data: {
          scoreId: score.id,
          oldValue: existing?.value,
          newValue: input.value,
          reason: input.reason,
        },
      });
      return score;
    });

    await this.audit.write({
      actorId: judgeId,
      action: existing ? 'SCORE_CHANGED' : 'SCORE_CREATED',
      resourceType: 'submission',
      resourceId: submissionId,
      metadata: {
        oldValue: existing?.value?.toString(),
        newValue: String(input.value),
        reason: input.reason,
      },
    });
    return result;
  }

  async leaderboard(contestId: string) {
    const contest = await this.prisma.contest.findUnique({ where: { id: contestId } });
    if (!contest?.resultsPublishedAt) return [];

    // Keep this ORM-only so contestId is never interpolated into raw SQL.
    const submissions = await this.prisma.submission.findMany({
      where: { contestId, status: SubmissionStatus.FINALIZED },
      select: {
        id: true,
        user: { select: { displayName: true } },
        scores: { select: { value: true } },
      },
    });

    return submissions
      .filter((submission) => submission.scores.length > 0)
      .map((submission) => {
        const values = submission.scores.map((row) => Number(row.value.toString()));
        const average = values.reduce((sum, value) => sum + value, 0) / values.length;
        return {
          submissionId: submission.id,
          displayName: submission.user.displayName,
          score: Math.round(average * 100) / 100,
          judgeCount: values.length,
        };
      })
      .sort((a, b) => b.score - a.score || a.submissionId.localeCompare(b.submissionId));
  }
}
