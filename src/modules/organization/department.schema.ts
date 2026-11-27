import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'departments', timestamps: true })
export class Department {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true, uppercase: true }) code: string;
  @Prop({ default: true }) active: boolean;
  @Prop({ type: String, default: null }) defaultShiftTemplateId?: string | null;
}
export const DepartmentSchema = SchemaFactory.createForClass(Department);
DepartmentSchema.index({ businessId: 1, code: 1 }, { unique: true });
