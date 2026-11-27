import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'user_invitations', timestamps: true })
export class UserInvitation {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true, unique: true }) tokenHash: string;
  @Prop({ required: true }) expiresAt: Date;
  @Prop({ type: Date, default: null }) acceptedAt: Date | null;
}

export const UserInvitationSchema = SchemaFactory.createForClass(UserInvitation);
UserInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
