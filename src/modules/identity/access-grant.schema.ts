import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'scoped_access_grants', timestamps: true })
export class AccessGrant {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true }) roleId: string;
  @Prop({ enum: ['business', 'branch'], required: true }) scopeType: string;
  // Null only for business-wide grants; branch grants require a branchId.
  @Prop({ type: String, default: null, index: true }) branchId?: string | null;
  @Prop({ enum: ['active', 'revoked'], default: 'active' }) status: string;
}
export const AccessGrantSchema = SchemaFactory.createForClass(AccessGrant);
AccessGrantSchema.index({ businessId: 1, userId: 1, status: 1 });
