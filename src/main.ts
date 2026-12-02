import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Detrás del túnel de Cloudflare: así Express ve la IP real y el protocolo original
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', true);
  }

  // Cabeceras de seguridad HTTP (HSTS, X-Content-Type-Options, X-Frame-Options, etc.)
  app.use(helmet());
  app.use(cookieParser());

  // En producción CORS_ORIGIN lista las webs permitidas; vacío = refleja origen (solo desarrollo) con credentials para cookie HttpOnly
  const origenes = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origenes.length > 0 ? origenes : true,
    credentials: true,
  });

  // Validación global de los DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT) || 3100;

  await app.listen(port);

  console.log(`Dashboard Empresarial Backend: http://localhost:${port}`);
}

bootstrap().catch((error: unknown) => {
  console.error('Error al iniciar Dashboard Empresarial Backend:', error);
  process.exitCode = 1;
});
