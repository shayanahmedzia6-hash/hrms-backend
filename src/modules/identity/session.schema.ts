import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'auth_sessions', timestamps: true })
export class AuthSession {
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ type: String, default: null, index: true }) businessId: string | null;
  @Prop({ required: true, unique: true }) tokenHash: string;
  @Prop({ required: true }) tokenVersion: number;
  @Prop({ required: true }) expiresAt: Date;
  @Prop({ type: Date, default: null }) revokedAt: Date | null;
}

export const AuthSessionSchema = SchemaFactory.createForClass(AuthSession);
AuthSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AuthSessionSchema.index({ userId: 1, revokedAt: 1 });
