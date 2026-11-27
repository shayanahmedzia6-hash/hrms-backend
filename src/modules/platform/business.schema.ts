import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'businesses', timestamps: true })
export class Business {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, uppercase: true })
  currency: string;

  @Prop({ required: true })
  timezone: string;

  @Prop({ enum: ['active', 'suspended', 'archived'], default: 'active' })
  status: string;

  @Prop({ required: true, min: 1 })
  branchLimit: number;

  @Prop({ default: 0, min: 0 })
  activeBranchCount: number;

  // Plan selection is recorded here; actual subscription billing is a later module.
  @Prop({ required: true, trim: true })
  subscriptionPlanCode: string;

  // Serializes concurrent permission revocations affecting the last administrator.
  @Prop({ default: 0 }) authorizationVersion: number;
}

export const BusinessSchema = SchemaFactory.createForClass(Business);
