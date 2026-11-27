import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'employee_transfers', timestamps: true })
export class EmployeeTransfer {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) employeeId: string;
  @Prop({ required: true }) fromBranchId: string;
  @Prop({ required: true }) toBranchId: string;
  @Prop({ required: true }) fromDepartmentId: string;
  @Prop({ required: true }) toDepartmentId: string;
  @Prop({ required: true }) transferredByUserId: string;
  @Prop({ required: true }) transferredAt: Date;
  @Prop({ type: String, default: null }) reason?: string | null;
}

export const EmployeeTransferSchema = SchemaFactory.createForClass(EmployeeTransfer);
EmployeeTransferSchema.index({ businessId: 1, employeeId: 1, transferredAt: -1 });
