import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './user.schema.js';
import {
  Role,
  RoleSchema,
  RolePermission,
  RolePermissionSchema,
} from './role.schema.js';
import { AccessGrant, AccessGrantSchema } from './access-grant.schema.js';
import { AuthSession, AuthSessionSchema } from './session.schema.js';
import { UserInvitation, UserInvitationSchema } from './invitation.schema.js';
import { Business, BusinessSchema } from '../platform/business.schema.js';
import { Branch, BranchSchema } from '../platform/branch.schema.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { IdentityService } from './identity.service.js';
import { PermissionsService } from './permissions.service.js';
import { TokenService } from './security/token.service.js';
import { AuthGuard, BusinessPermissionGuard, PlatformGuard } from './guards.js';
import { LoginAttempt, LoginAttemptSchema } from './login-attempt.schema.js';
import { LoginLimiterService } from './login-limiter.service.js';
import { MfaService } from './mfa.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Role.name, schema: RoleSchema },
      { name: RolePermission.name, schema: RolePermissionSchema },
      { name: AccessGrant.name, schema: AccessGrantSchema },
      { name: AuthSession.name, schema: AuthSessionSchema },
      { name: UserInvitation.name, schema: UserInvitationSchema },
      { name: Business.name, schema: BusinessSchema },
      { name: Branch.name, schema: BranchSchema },
      { name: LoginAttempt.name, schema: LoginAttemptSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService, IdentityService, PermissionsService, TokenService, LoginLimiterService, MfaService,
    AuthGuard, BusinessPermissionGuard, PlatformGuard,
    { provide: APP_GUARD, useExisting: AuthGuard },
  ],
  exports: [AuthService, IdentityService, PermissionsService, BusinessPermissionGuard, PlatformGuard],
})
export class IdentityModule {}
