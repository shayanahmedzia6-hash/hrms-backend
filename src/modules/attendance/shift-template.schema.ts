import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'shift_templates', timestamps: true })
export class ShiftTemplate {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) startTimeLocal: string;
  @Prop({ required: true }) endTimeLocal: string;
  @Prop({ required: true }) timezone: string;
  @Prop({ required: true, min: 0 }) graceMinutes: number;
  @Prop({ default: true }) active: boolean;
}
export const ShiftTemplateSchema = SchemaFactory.createForClass(ShiftTemplate);

@Schema({ collection: 'raw_punch_events', timestamps: true })
export class RawPunchEvent {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) branchId: string;
  @Prop({ required: true, index: true }) deviceId: string;
  @Prop({ required: true }) deviceEventId: string;
  @Prop({ required: true }) employeeId: string;
  @Prop({ required: true }) punchedAtUtc: Date;
  @Prop({ required: true }) receivedAtUtc: Date;
}
export const RawPunchEventSchema = SchemaFactory.createForClass(RawPunchEvent);
RawPunchEventSchema.index(
  { businessId: 1, deviceId: 1, deviceEventId: 1 },
  { unique: true },
);
