import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'branches', timestamps: true })
export class Branch {
  @Prop({ required: true, index: true })
  businessId: string;

  @Prop({ required: true, trim: true, uppercase: true })
  code: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true })
  timezone: string;

  @Prop({ enum: ['active', 'archived'], default: 'active' })
  status: string;

  @Prop({ type: Date, default: null })
  archivedAt?: Date | null;
}

export const BranchSchema = SchemaFactory.createForClass(Branch);
BranchSchema.index({ businessId: 1, code: 1 }, { unique: true });
