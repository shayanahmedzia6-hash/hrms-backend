import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  PayrollPeriod,
  PayrollPeriodSchema,
  PayrollRun,
  PayrollRunSchema,
} from './payroll-run.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PayrollPeriod.name, schema: PayrollPeriodSchema },
      { name: PayrollRun.name, schema: PayrollRunSchema },
    ]),
  ],
})
export class PayrollModule {}
