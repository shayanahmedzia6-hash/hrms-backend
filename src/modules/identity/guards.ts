import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from './auth.service.js';
import { PermissionsService } from './permissions.service.js';
import type { AuthenticatedRequest } from './auth.types.js';
import type { Permission } from './permissions.js';

const PUBLIC = 'hrms:public';
const PERMISSION = 'hrms:permission';

export const Public = () => SetMetadata(PUBLIC, true);
export const RequirePermission = (permission: Permission) => SetMetadata(PERMISSION, permission);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const auth = request.headers.authorization;
    if (!auth?.startsWith('Bearer ') || auth.length < 15) throw new UnauthorizedException('Authentication required');
    request.actor = await this.auth.authenticate(auth.slice(7));
    return true;
  }
}

@Injectable()
export class PlatformGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.actor?.accountType !== 'platform' || request.actor.businessId !== null) {
      throw new ForbiddenException('Platform superadmin access required');
    }
    return true;
  }
}

@Injectable()
export class BusinessPermissionGuard implements CanActivate {
  constructor(private reflector: Reflector, private permissions: PermissionsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.actor?.accountType !== 'business' || !request.actor.businessId) {
      throw new ForbiddenException('Business membership required');
    }
    const permission = this.reflector.getAllAndOverride<Permission>(PERMISSION, [context.getHandler(), context.getClass()]);
    if (!permission) throw new ForbiddenException('Route has no permission policy');
    request.accessScope = await this.permissions.require(request.actor, permission);
    return true;
  }
}
