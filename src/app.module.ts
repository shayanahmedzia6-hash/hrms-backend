import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './health/health.controller.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { OrganizationModule } from './modules/organization/organization.module.js';
import { AttendanceModule } from './modules/attendance/attendance.module.js';
import { RequestsModule } from './modules/requests/requests.module.js';
import { PayrollModule } from './modules/payroll/payroll.module.js';
import { FinanceModule } from './modules/finance/finance.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        dbName: config.get<string>('MONGODB_DB_NAME') ?? 'hrms',
      }),
    }),
    PlatformModule,
    IdentityModule,
    OrganizationModule,
    AttendanceModule,
    RequestsModule,
    PayrollModule,
    FinanceModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
