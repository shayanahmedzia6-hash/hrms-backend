import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'roles', timestamps: true })
export class Role {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true }) name: string;
  @Prop({ default: false }) isSystem: boolean;
}
export const RoleSchema = SchemaFactory.createForClass(Role);
RoleSchema.index({ businessId: 1, name: 1 }, { unique: true });

@Schema({ collection: 'role_permissions', timestamps: true })
export class RolePermission {
  @Prop({ required: true, index: true }) businessId: string;
  @Prop({ required: true, index: true }) roleId: string;
  @Prop({ required: true }) permission: string;
}
export const RolePermissionSchema =
  SchemaFactory.createForClass(RolePermission);
RolePermissionSchema.index(
  { businessId: 1, roleId: 1, permission: 1 },
  { unique: true },
);
