import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'requests', timestamps: true })
export class EmployeeRequest {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) branchId: string;
  @Prop({ required: true, index: true }) employeeId: string;
  @Prop({
    required: true,
    enum: ['leave', 'wfh', 'overtime', 'correction', 'waiver'],
  })
  type: string;
  @Prop({
    required: true,
    enum: ['draft', 'submitted', 'approved', 'rejected', 'cancelled'],
  })
  status: string;
  @Prop({ type: Date, default: null }) submittedAt?: Date | null;
}
export const EmployeeRequestSchema =
  SchemaFactory.createForClass(EmployeeRequest);
EmployeeRequestSchema.index({ businessId: 1, employeeId: 1, createdAt: -1 });
