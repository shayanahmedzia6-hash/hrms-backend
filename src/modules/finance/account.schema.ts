import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'chart_of_accounts', timestamps: true })
export class Account {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) code: string;
  @Prop({ required: true }) name: string;
  @Prop({
    required: true,
    enum: ['asset', 'liability', 'equity', 'revenue', 'expense'],
  })
  nature: string;
  @Prop({ type: String, default: null }) parentId?: string | null;
  @Prop({ default: true }) isPosting: boolean;
  @Prop({ default: false }) isSystem: boolean;
  @Prop({ default: true }) active: boolean;
}
export const AccountSchema = SchemaFactory.createForClass(Account);
AccountSchema.index({ businessId: 1, code: 1 }, { unique: true });
