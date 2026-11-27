import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'shift_templates', timestamps: true })
export class ShiftTemplate {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) startTimeLocal: string;
  @Prop({ required: true }) endTimeLocal: string;
  @Prop({ required: true }) timezone: string;
  @Prop({ required: true, min: 0 }) graceMinutes: number;
  @Prop({ required: true }) createdByUserId: string;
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

@Schema({ collection: 'shift_assignment_events', timestamps: true })
export class ShiftAssignmentEvent {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, enum: ['employee', 'department'] }) targetType: string;
  @Prop({ required: true, index: true }) targetId: string;
  @Prop({ type: String, default: null }) branchId?: string | null;
  @Prop({ type: String, default: null }) previousShiftTemplateId?: string | null;
  @Prop({ type: String, default: null }) newShiftTemplateId?: string | null;
  @Prop({ required: true }) changedByUserId: string;
  @Prop({ required: true }) changedAt: Date;
}
export const ShiftAssignmentEventSchema = SchemaFactory.createForClass(ShiftAssignmentEvent);
ShiftAssignmentEventSchema.index({ businessId: 1, targetType: 1, targetId: 1, changedAt: -1 });
