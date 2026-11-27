import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'auth_login_attempts' })
export class LoginAttempt {
  @Prop({ required: true, unique: true }) key: string;
  @Prop({ required: true, default: 0 }) attempts: number;
  @Prop({ required: true }) expiresAt: Date;
}

export const LoginAttemptSchema = SchemaFactory.createForClass(LoginAttempt);
LoginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
