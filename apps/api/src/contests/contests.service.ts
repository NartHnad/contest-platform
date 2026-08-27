import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ContestStatus } from '../generated/prisma/client';
@Injectable()
export class ContestsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  listPublic() { return this.prisma.contest.findMany({ where: { status: { in: [ContestStatus.PUBLISHED, ContestStatus.CLOSED] } }, orderBy: { submissionClose: 'asc' } }); }
  async getPublic(slug: string) { const c = await this.prisma.contest.findUnique({ where: { slug } }); if (!c || c.status === ContestStatus.DRAFT) throw new NotFoundException('Contest not found'); return c; }
  listAll() { return this.prisma.contest.findMany({ orderBy: { createdAt: 'desc' } }); }
  async create(actorId: string, data: any) { const c = await this.prisma.contest.create({ data }); await this.audit.write({ actorId, action: 'CONTEST_CREATED', resourceType: 'contest', resourceId: c.id }); return c; }
  async update(actorId: string, id: string, data: any) { const old=await this.prisma.contest.findUnique({where:{id}}); if(!old) throw new NotFoundException('Contest not found'); const merged={...old,...data}; if(!(merged.registrationOpen < merged.registrationClose && merged.submissionOpen < merged.submissionClose)) throw new BadRequestException('Contest schedule is invalid'); const c = await this.prisma.contest.update({ where: { id }, data }); await this.audit.write({ actorId, action: 'CONTEST_UPDATED', resourceType: 'contest', resourceId: id, metadata: { fields: Object.keys(data) } }); return c; }
  async publish(actorId: string, id: string) {
    const c = await this.prisma.contest.findUnique({ where: { id } }); if (!c) throw new NotFoundException('Contest not found');
    if (!(c.registrationOpen < c.registrationClose && c.submissionOpen < c.submissionClose)) throw new BadRequestException('Contest schedule is invalid');
    const updated = await this.prisma.contest.update({ where: { id }, data: { status: ContestStatus.PUBLISHED } });
    await this.audit.write({ actorId, action: 'CONTEST_PUBLISHED', resourceType: 'contest', resourceId: id }); return updated;
  }
  async publishResults(actorId:string,id:string){const c=await this.prisma.contest.findUnique({where:{id}});if(!c)throw new NotFoundException('Contest not found');if(c.status!==ContestStatus.PUBLISHED)throw new BadRequestException('Contest must be published before results can be released');if(new Date()<c.submissionClose)throw new BadRequestException('Cannot publish results before submission deadline');const updated=await this.prisma.contest.update({where:{id},data:{resultsPublishedAt:new Date(),status:ContestStatus.CLOSED}});await this.audit.write({actorId,action:'RESULTS_PUBLISHED',resourceType:'contest',resourceId:id});return updated;}

  async register(userId: string, contestId: string) {
    const c = await this.prisma.contest.findUnique({ where: { id: contestId } }); if (!c || c.status !== ContestStatus.PUBLISHED) throw new NotFoundException('Contest not available');
    const now = new Date(); if (now < c.registrationOpen || now > c.registrationClose) throw new BadRequestException('Registration is closed');
    return this.prisma.registration.upsert({ where: { userId_contestId: { userId, contestId } }, update: {}, create: { userId, contestId } });
  }
}
