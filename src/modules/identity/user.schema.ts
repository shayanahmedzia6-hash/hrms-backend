import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'users', timestamps: true })
export class User {
  // Only platform superadmins may have a null businessId.
  @Prop({ type: String, default: null, index: true })
  businessId: string | null;

  @Prop({ required: true, trim: true, lowercase: true })
  email: string;

  // Invitations start without a password; the recipient chooses one.
  @Prop({ type: String, default: null, select: false })
  passwordHash: string | null;

  @Prop({ type: String, default: null })
  employeeCode?: string | null;

  @Prop({ enum: ['platform', 'business'], required: true })
  accountType: string;

  @Prop({ enum: ['invited', 'active', 'suspended'], default: 'invited' })
  status: string;

  @Prop({ default: 0, min: 0 })
  tokenVersion: number;

  @Prop({ default: false }) mfaEnabled: boolean;
  @Prop({ type: String, default: null, select: false }) mfaSecretEncrypted: string | null;
  @Prop({ type: String, default: null, select: false }) mfaPendingEncrypted: string | null;
  @Prop({ type: Date, default: null }) mfaPendingAt: Date | null;
  @Prop({ type: [String], default: [], select: false }) mfaRecoveryHashes: string[];
  @Prop({ default: -1 }) mfaLastStep: number;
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
