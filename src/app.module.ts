import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';

import { databaseConfig } from './config/database.config';
import { envValidationSchema } from './config/env.validation';
import { AuthModule } from './modules/auth/authModule';
import { EmpresasModule } from './modules/empresas/empresasModule';
import { DashboardsModule } from './modules/dashboards/dashboardsModule';
import { PeriodosModule } from './modules/periodos/periodosModule';
import { AsignacionesModule } from './modules/asignaciones/asignacionesModule';
import { UsuariosModule } from './modules/usuarios/usuariosModule';
import { HealthController } from './modules/health/healthController';
import { LicenciasModule } from './modules/licencias/licenciasModule';
import { AuditoriaModule } from './modules/auditoria/auditoriaModule';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: databaseConfig,
    }),

    AuthModule,
    EmpresasModule,
    DashboardsModule,
    PeriodosModule,
    AsignacionesModule,
    UsuariosModule,
    LicenciasModule,
    AuditoriaModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
