import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'employees', timestamps: true })
export class Employee {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) branchId: string;
  // Every employee belongs to one primary department.
  @Prop({ required: true, index: true }) primaryDepartmentId: string;
  @Prop({ required: true }) employeeCode: string;
  @Prop({ required: true }) fullName: string;
  @Prop({ type: String, default: null }) userId?: string | null;
  @Prop({ enum: ['active', 'inactive', 'terminated'], default: 'active' })
  status: string;
}
export const EmployeeSchema = SchemaFactory.createForClass(Employee);
EmployeeSchema.index({ businessId: 1, employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ businessId: 1, branchId: 1, status: 1 });
