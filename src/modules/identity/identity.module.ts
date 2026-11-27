import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './user.schema.js';
import {
  Role,
  RoleSchema,
  RolePermission,
  RolePermissionSchema,
} from './role.schema.js';
import { AccessGrant, AccessGrantSchema } from './access-grant.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Role.name, schema: RoleSchema },
      { name: RolePermission.name, schema: RolePermissionSchema },
      { name: AccessGrant.name, schema: AccessGrantSchema },
    ]),
  ],
})
export class IdentityModule {}
