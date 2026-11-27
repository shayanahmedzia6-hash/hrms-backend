import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { Business } from '../platform/business.schema.js';
import { User } from './user.schema.js';
import { AuthSession } from './session.schema.js';
import { UserInvitation } from './invitation.schema.js';
import { PermissionsService } from './permissions.service.js';
import { hashPassword, verifyPassword } from './security/password.js';
import { TokenService, newOpaqueToken, tokenHash } from './security/token.service.js';
import type { Actor } from './auth.types.js';
import type { z } from 'zod';
import type { loginInput } from './auth.dto.js';
import { LoginLimiterService } from './login-limiter.service.js';
import { MfaService } from './mfa.service.js';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(Business.name) private businesses: Model<Business>,
    @InjectModel(AuthSession.name) private sessions: Model<AuthSession>,
    @InjectModel(UserInvitation.name) private invitations: Model<UserInvitation>,
    @InjectConnection() private connection: Connection,
    private tokens: TokenService,
    private permissions: PermissionsService,
    private limiter: LoginLimiterService,
    private mfa: MfaService,
  ) {}

  private async checkBusiness(businessId: string | null): Promise<void> {
    if (businessId && !(await this.businesses.exists({ _id: businessId, status: 'active' }))) {
      throw new UnauthorizedException('Account unavailable');
    }
  }

  async login(input: z.infer<typeof loginInput>, ip = 'unknown') {
    const identity = `${input.accountType}:${input.businessCode?.toUpperCase() ?? ''}:${input.email}`;
    await this.limiter.assertAllowed(identity, ip);
    if (input.accountType === 'business' && !input.businessCode) throw new UnauthorizedException('Invalid credentials');
    const business = input.accountType === 'business'
      ? await this.businesses.findOne({ code: input.businessCode!.toUpperCase(), status: 'active' }).lean()
      : null;
    const businessId = input.accountType === 'platform' ? null : business ? String(business._id) : '__invalid__';
    const user = await this.users.findOne({ businessId, accountType: input.accountType, email: input.email, status: 'active' }).select('+passwordHash').lean();
    if (!(await verifyPassword(input.password, user?.passwordHash ?? null)) || !user) {
      await this.limiter.failure(identity, ip);
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.mfaEnabled) {
      if (!input.mfaCode) {
        await this.limiter.failure(identity, ip);
        throw new UnauthorizedException('Two-step verification code required');
      }
      try { await this.mfa.verifyLogin(String(user._id), input.mfaCode); }
      catch (error) { await this.limiter.failure(identity, ip); throw error; }
    }
    await this.limiter.success(identity, ip);
    return this.issueSession({ id: String(user._id), email: user.email, businessId: user.businessId, accountType: user.accountType as Actor['accountType'] }, user.tokenVersion);
  }

  private async issueSession(actor: Actor, version: number) {
    const refreshToken = newOpaqueToken();
    await this.sessions.create({
      userId: actor.id,
      businessId: actor.businessId,
      tokenHash: tokenHash(refreshToken),
      tokenVersion: version,
      expiresAt: new Date(Date.now() + SESSION_MS),
      revokedAt: null,
    });
    return { accessToken: await this.tokens.signAccess({ userId: actor.id, businessId: actor.businessId, accountType: actor.accountType, tokenVersion: version }), refreshToken, account: actor };
  }

  async authenticate(accessToken: string): Promise<Actor> {
    const claims = await this.tokens.verifyAccess(accessToken);
    const user = await this.users.findOne({
      _id: claims.userId,
      businessId: claims.businessId,
      accountType: claims.accountType,
      tokenVersion: claims.tokenVersion,
      status: 'active',
    }).lean();
    if (!user) throw new UnauthorizedException('Session expired or revoked');
    await this.checkBusiness(user.businessId);
    return { id: String(user._id), email: user.email, businessId: user.businessId, accountType: user.accountType as Actor['accountType'] };
  }

  async refresh(refreshToken: string) {
    const oldHash = tokenHash(refreshToken);
    const session = await this.sessions.findOne({ tokenHash: oldHash, revokedAt: null, expiresAt: { $gt: new Date() } }).lean();
    if (!session) throw new UnauthorizedException('Refresh session expired');
    const user = await this.users.findOne({ _id: session.userId, businessId: session.businessId, status: 'active', tokenVersion: session.tokenVersion }).lean();
    if (!user) throw new UnauthorizedException('Refresh session revoked');
    await this.checkBusiness(user.businessId);
    const nextToken = newOpaqueToken();
    const changed = await this.sessions.findOneAndUpdate(
      { _id: session._id, tokenHash: oldHash, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { tokenHash: tokenHash(nextToken), expiresAt: new Date(Date.now() + SESSION_MS) } },
      { new: true },
    );
    if (!changed) throw new UnauthorizedException('Refresh token already used');
    const actor: Actor = { id: String(user._id), email: user.email, businessId: user.businessId, accountType: user.accountType as Actor['accountType'] };
    return { refreshToken: nextToken, accessToken: await this.tokens.signAccess({ userId: actor.id, businessId: actor.businessId, accountType: actor.accountType, tokenVersion: user.tokenVersion }), account: actor };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) await this.sessions.updateOne({ tokenHash: tokenHash(refreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } });
  }

  async logoutAll(actor: Actor) {
    await this.users.updateOne({ _id: actor.id, businessId: actor.businessId }, { $inc: { tokenVersion: 1 } });
    await this.sessions.updateMany({ userId: actor.id, businessId: actor.businessId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }

  async changePassword(actor: Actor, currentPassword: string, newPassword: string) {
    const user = await this.users.findOne({ _id: actor.id, businessId: actor.businessId }).select('+passwordHash').lean();
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) throw new UnauthorizedException('Current password is incorrect');
    if (await verifyPassword(newPassword, user.passwordHash)) throw new ConflictException('New password must differ');
    await this.users.updateOne({ _id: actor.id, businessId: actor.businessId }, { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { tokenVersion: 1 } });
    await this.sessions.updateMany({ userId: actor.id, businessId: actor.businessId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }

  async acceptInvitation(token: string, password: string) {
    const hash = tokenHash(token);
    return this.connection.transaction(async (session) => {
      const invitation = await this.invitations.findOneAndUpdate(
        { tokenHash: hash, acceptedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { acceptedAt: new Date() } },
        { new: true, session },
      );
      if (!invitation) throw new UnauthorizedException('Invitation invalid or expired');
      await this.checkBusiness(invitation.businessId);
      const updated = await this.users.updateOne(
        { _id: invitation.userId, businessId: invitation.businessId, status: 'invited' },
        { $set: { status: 'active', passwordHash: await hashPassword(password) } },
        { session },
      );
      if (updated.modifiedCount !== 1) throw new ConflictException('Invitation already accepted or user unavailable');
      return { accepted: true };
    });
  }

  async me(actor: Actor) {
    return {
      account: actor,
      permissions: actor.accountType === 'platform' ? { platform: true } : await this.permissions.all(actor),
    };
  }
}
