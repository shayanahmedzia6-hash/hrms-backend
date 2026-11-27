import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'users', timestamps: true })
export class User {
  // Only platform superadmins may have a null businessId.
  @Prop({ default: null, index: true })
  businessId: string | null;

  @Prop({ required: true, trim: true, lowercase: true })
  email: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ default: null })
  employeeCode?: string | null;

  @Prop({ enum: ['platform', 'business'], required: true })
  accountType: string;

  @Prop({ enum: ['active', 'suspended'], default: 'active' })
  status: string;

  @Prop({ default: 0, min: 0 })
  tokenVersion: number;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ businessId: 1, email: 1 }, { unique: true });
UserSchema.index(
  { businessId: 1, employeeCode: 1 },
  {
    unique: true,
    partialFilterExpression: { employeeCode: { $type: 'string' } },
  },
);
