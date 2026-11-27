import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'payroll_periods', timestamps: true })
export class PayrollPeriod {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) monthKey: string;
  @Prop({ enum: ['open', 'processing', 'locked'], default: 'open' })
  status: string;
  @Prop({ type: Date, default: null }) lockedAt?: Date | null;
}
export const PayrollPeriodSchema = SchemaFactory.createForClass(PayrollPeriod);
PayrollPeriodSchema.index({ businessId: 1, monthKey: 1 }, { unique: true });

@Schema({ collection: 'payroll_runs', timestamps: true })
export class PayrollRun {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) periodId: string;
  @Prop({ enum: ['draft', 'approved', 'posted', 'locked'], default: 'draft' })
  status: string;
  @Prop({ required: true }) currency: string;
  @Prop({ type: String, default: null }) journalId?: string | null;
}
export const PayrollRunSchema = SchemaFactory.createForClass(PayrollRun);
