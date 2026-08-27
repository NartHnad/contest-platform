import { BadRequestException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { FileStatus, Role } from '../generated/prisma/client';
import { AuditService } from '../audit/audit.service';

const ADMIN_ROLES = new Set<Role>([Role.ADMIN, Role.SUPER_ADMIN]);

const EXTENSIONS: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/zip': ['.zip'],
};
function validMagic(mime:string, bytes:Buffer){
  if(mime==='application/pdf') return bytes.subarray(0,5).toString('ascii')==='%PDF-';
  if(mime==='image/png') return bytes.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  if(mime==='image/jpeg') return bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
  if(mime==='application/zip'||mime==='application/vnd.openxmlformats-officedocument.wordprocessingml.document') return bytes[0]===0x50&&bytes[1]===0x4b&&((bytes[2]===0x03&&bytes[3]===0x04)||(bytes[2]===0x05&&bytes[3]===0x06)||(bytes[2]===0x07&&bytes[3]===0x08));
  return false;
}

@Injectable()
export class FilesService {
  private s3?: S3Client;
  constructor(private config: ConfigService, private prisma: PrismaService, private audit: AuditService) {
    if (config.get<boolean>('R2_ENABLED')) this.s3 = new S3Client({ region:'auto', endpoint:`https://${config.getOrThrow<string>('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`, credentials:{ accessKeyId:config.getOrThrow<string>('R2_ACCESS_KEY_ID'), secretAccessKey:config.getOrThrow<string>('R2_SECRET_ACCESS_KEY') } });
  }
  async presign(userId: string, input: any) {
    if (!this.s3) throw new ServiceUnavailableException('Object storage is not configured');
    const max = (this.config.get<number>('R2_MAX_UPLOAD_MB') ?? 50) * 1024 * 1024;
    if (input.sizeBytes > max) throw new BadRequestException('File exceeds upload limit');
    const extension=extname(input.originalName).toLowerCase();
    if(!EXTENSIONS[input.mimeType]?.includes(extension)) throw new BadRequestException('File extension does not match allowed MIME type');
    if (input.submissionId) {
      const s = await this.prisma.submission.findUnique({ where:{id:input.submissionId}, include:{contest:true} });
      if (!s) throw new NotFoundException();
      if (s.userId !== userId) throw new ForbiddenException();
      if (s.status !== 'DRAFT') throw new BadRequestException('Cannot attach files to a finalized submission');
      const now=new Date(); if(now<s.contest.submissionOpen||now>s.contest.submissionClose) throw new BadRequestException('Submission window is closed');
    }
    const objectKey = `staging/users/${userId}/${new Date().getUTCFullYear()}/${randomUUID()}${extension}`;
    const file = await this.prisma.submissionFile.create({ data:{ ownerId:userId, submissionId:input.submissionId, objectKey, originalName:input.originalName, mimeType:input.mimeType, sizeBytes:input.sizeBytes } });
    const command = new PutObjectCommand({ Bucket:this.config.getOrThrow<string>('R2_BUCKET'), Key:objectKey, ContentType:input.mimeType });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn:300 });
    return { fileId:file.id, objectKey, uploadUrl, expiresIn:300 };
  }
  async download(user:{id:string;role:Role;mfaEnabled:boolean},fileId:string){
    if(!this.s3) throw new ServiceUnavailableException('Object storage is not configured');
    const file=await this.prisma.submissionFile.findUnique({where:{id:fileId}});
    if(!file||file.status!==FileStatus.READY) throw new NotFoundException('File not available');
    const ownerAccess = file.ownerId === user.id;
    let privilegedAccess = ADMIN_ROLES.has(user.role);
    if (!ownerAccess && !privilegedAccess && user.role === Role.JUDGE && file.submissionId) {
      const assignment = await this.prisma.judgeAssignment.findUnique({
        where: { judgeId_submissionId: { judgeId: user.id, submissionId: file.submissionId } },
      });
      privilegedAccess = !!assignment;
    }
    if (!ownerAccess && !privilegedAccess) throw new ForbiddenException('File access denied');
    if (privilegedAccess && !user.mfaEnabled) throw new ForbiddenException('MFA must be enabled for privileged file access');
    const command=new GetObjectCommand({Bucket:this.config.getOrThrow<string>('R2_BUCKET'),Key:file.objectKey,ResponseContentDisposition:`attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`});
    const url=await getSignedUrl(this.s3,command,{expiresIn:300});
    await this.audit.write({actorId:user.id,action:'FILE_DOWNLOAD_AUTHORIZED',resourceType:'submission_file',resourceId:file.id});
    return {url,expiresIn:300,originalName:file.originalName};
  }

  async complete(userId:string, fileId:string, clientSha256?:string) {
    if (!this.s3) throw new ServiceUnavailableException('Object storage is not configured');
    const file = await this.prisma.submissionFile.findUnique({ where:{id:fileId} });
    if (!file) throw new NotFoundException();
    if (file.ownerId !== userId) throw new ForbiddenException();
    if(file.status!==FileStatus.PENDING) throw new BadRequestException('File is already processed');
    try{
      const object=await this.s3.send(new GetObjectCommand({Bucket:this.config.getOrThrow<string>('R2_BUCKET'),Key:file.objectKey}));
      const contentType=(object.ContentType??'').split(';')[0].trim();
      if(Number(object.ContentLength??-1)!==file.sizeBytes||contentType!==file.mimeType) throw new BadRequestException('Uploaded object metadata does not match');
      if(!object.Body) throw new BadRequestException('Uploaded object is empty');
      const hash=createHash('sha256'); let total=0; let prefix=Buffer.alloc(0);
      for await (const rawChunk of object.Body as any){const chunk=Buffer.from(rawChunk);total+=chunk.length;hash.update(chunk);if(prefix.length<16)prefix=Buffer.concat([prefix,chunk]).subarray(0,16);if(total>file.sizeBytes)throw new BadRequestException('Uploaded object exceeds declared size');}
      if(total!==file.sizeBytes||!validMagic(file.mimeType,prefix)) throw new BadRequestException('File signature or size validation failed');
      const sha256=hash.digest('hex'); if(clientSha256&&clientSha256!==sha256) throw new BadRequestException('File checksum validation failed');

      // Promote the verified bytes to a different key. The original presigned PUT URL
      // can only overwrite the staging key, so it cannot mutate the object users/judges
      // will later download. CopySourceIfMatch also closes the GET -> COPY race.
      const bucket=this.config.getOrThrow<string>('R2_BUCKET');
      const verifiedKey=file.objectKey.replace(/^staging\//,'verified/');
      const copySource=`${bucket}/${file.objectKey.split('/').map(encodeURIComponent).join('/')}`;
      await this.s3.send(new CopyObjectCommand({
        Bucket:bucket,
        Key:verifiedKey,
        CopySource:copySource,
        CopySourceIfMatch:object.ETag,
        ContentType:file.mimeType,
        MetadataDirective:'REPLACE',
      }));
      const updated=await this.prisma.submissionFile.update({where:{id:file.id},data:{objectKey:verifiedKey,status:FileStatus.READY,sha256}});
      await this.s3.send(new DeleteObjectCommand({Bucket:bucket,Key:file.objectKey})).catch(()=>undefined);
      await this.audit.write({actorId:userId,action:'FILE_UPLOAD_COMPLETED',resourceType:'submission_file',resourceId:file.id,metadata:{objectKey:verifiedKey,size:file.sizeBytes,sha256}});
      return updated;
    }catch(error){
      if(error instanceof BadRequestException){await this.prisma.submissionFile.update({where:{id:file.id},data:{status:FileStatus.REJECTED}}).catch(()=>undefined);throw error;}
      throw new ServiceUnavailableException('Unable to validate uploaded file right now');
    }
  }
}
