import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/http-exception.filter';

async function bootstrap(){
  const app=await NestFactory.create(AppModule,{bufferLogs:true,bodyParser:false});
  const config=app.get(ConfigService);
  app.setGlobalPrefix('api/v1');
  const httpServer=app.getHttpAdapter().getInstance(); httpServer.set('trust proxy',config.get<number>('TRUST_PROXY')??1);
  app.use(express.json({limit:'1mb'}));
  app.use(express.urlencoded({extended:true,limit:'1mb'}));
  app.use(cookieParser());
  app.use(helmet({contentSecurityPolicy:false,crossOriginResourcePolicy:{policy:'same-site'}}));
  const origins=(config.get<string>('CORS_ORIGINS')??'').split(',').map(x=>x.trim()).filter(Boolean);
  app.enableCors({origin:origins,credentials:true,methods:['GET','POST','PUT','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','X-CSRF-Token','X-Request-ID']});
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  await app.listen(config.get<number>('API_PORT')??4000,'0.0.0.0');
}
bootstrap();
