import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { User } from './user.schema.js';
import { verifyPassword } from './security/password.js';
import { matchTotpStep, newTotpSecret } from './security/totp.js';
import { tokenHash } from './security/token.service.js';
import type { Actor } from './auth.types.js';
import { LoginLimiterService } from './login-limiter.service.js';

const PENDING_MS = 10 * 60 * 1000;

@Injectable()
export class MfaService {
  constructor(
    @InjectModel(User.name) private users: Model<User>,
    private config: ConfigService,
    private limiter: LoginLimiterService,
  ) {}

  private encryptionKey(): Buffer {
    const hex = this.config.getOrThrow<string>('MFA_ENCRYPTION_KEY');
    if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('MFA_ENCRYPTION_KEY must be 32 random bytes encoded as 64 hex characters');
    return Buffer.from(hex, 'hex');
  }

  private encrypt(secret: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const bytes = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return `v1.${iv.toString('base64url')}.${bytes.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}`;
  }

  private decrypt(value: string): string {
    const [version, iv, bytes, tag] = value.split('.');
    if (version !== 'v1' || !iv || !bytes || !tag) throw new Error('Invalid MFA secret format');
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(bytes, 'base64url')), decipher.final()]).toString('utf8');
  }

  async status(actor: Actor) {
    const user = await this.users.findOne({ _id: actor.id, businessId: actor.businessId }).lean();
    return { enabled: Boolean(user?.mfaEnabled) };
  }

  async setup(actor: Actor, currentPassword: string) {
    const user = await this.users.findOne({ _id: actor.id, businessId: actor.businessId }).select('+passwordHash').lean();
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) throw new UnauthorizedException('Current password is incorrect');
    if (user.mfaEnabled) throw new ConflictException('Two-step verification is already enabled');
    const secret = newTotpSecret();
    await this.users.updateOne({ _id: actor.id, businessId: actor.businessId, mfaEnabled: false }, { $set: { mfaPendingEncrypted: this.encrypt(secret), mfaPendingAt: new Date() } });
    const label = encodeURIComponent(`HRMS:${user.email}`);
    return { secret, otpAuthUri: `otpauth://totp/${label}?secret=${secret}&issuer=HRMS&algorithm=SHA1&digits=6&period=30` };
  }

  async activate(actor: Actor, code: string) {
    const limiterId = `mfa:setup:${actor.id}`;
    await this.limiter.assertAllowed(limiterId, 'mfa-setup');
    const user = await this.users.findOne({ _id: actor.id, businessId: actor.businessId, mfaEnabled: false }).select('+mfaPendingEncrypted').lean();
    if (!user?.mfaPendingEncrypted || !user.mfaPendingAt || Date.now() - user.mfaPendingAt.getTime() > PENDING_MS) {
      throw new ForbiddenException('Start two-step verification setup again');
    }
    const secret = this.decrypt(user.mfaPendingEncrypted);
    const step = matchTotpStep(secret, code);
    if (step === null) {
      await this.limiter.failure(limiterId, 'mfa-setup');
      throw new UnauthorizedException('Invalid verification code');
    }
    await this.limiter.success(limiterId, 'mfa-setup');
    const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(10).toString('base64url'));
    const update = await this.users.updateOne(
      { _id: actor.id, businessId: actor.businessId, mfaEnabled: false, mfaPendingEncrypted: user.mfaPendingEncrypted },
      { $set: { mfaEnabled: true, mfaSecretEncrypted: user.mfaPendingEncrypted, mfaRecoveryHashes: recoveryCodes.map(tokenHash), mfaLastStep: -1, mfaPendingEncrypted: null, mfaPendingAt: null }, $inc: { tokenVersion: 1 } },
    );
    if (update.modifiedCount !== 1) throw new ConflictException('Two-step verification state changed');
    return { recoveryCodes };
  }

  async verifyLogin(userId: string, code: string) {
    const user = await this.users.findOne({ _id: userId, status: 'active', mfaEnabled: true }).select('+mfaSecretEncrypted +mfaRecoveryHashes').lean();
    if (!user?.mfaSecretEncrypted) throw new UnauthorizedException('Two-step verification unavailable');
    const step = /^\d{6}$/.test(code) ? matchTotpStep(this.decrypt(user.mfaSecretEncrypted), code, Date.now(), user.mfaLastStep) : null;
    if (step !== null) {
      const updated = await this.users.updateOne({ _id: userId, mfaEnabled: true, mfaLastStep: { $lt: step } }, { $set: { mfaLastStep: step } });
      if (updated.modifiedCount === 1) return;
    }
    const recoveryHash = tokenHash(code);
    if (user.mfaRecoveryHashes.includes(recoveryHash)) {
      const updated = await this.users.updateOne({ _id: userId, mfaEnabled: true, mfaRecoveryHashes: recoveryHash }, { $pull: { mfaRecoveryHashes: recoveryHash } });
      if (updated.modifiedCount === 1) return;
    }
    throw new UnauthorizedException('Invalid or already used two-step verification code');
  }

  async disable(actor: Actor, currentPassword: string, code: string) {
    const limiterId = `mfa:disable:${actor.id}`;
    await this.limiter.assertAllowed(limiterId, 'mfa-disable');
    const user = await this.users.findOne({ _id: actor.id, businessId: actor.businessId }).select('+passwordHash').lean();
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) throw new UnauthorizedException('Current password is incorrect');
    try { await this.verifyLogin(actor.id, code); }
    catch (error) { await this.limiter.failure(limiterId, 'mfa-disable'); throw error; }
    await this.limiter.success(limiterId, 'mfa-disable');
    await this.users.updateOne({ _id: actor.id, businessId: actor.businessId }, { $set: { mfaEnabled: false, mfaSecretEncrypted: null, mfaPendingEncrypted: null, mfaPendingAt: null, mfaRecoveryHashes: [], mfaLastStep: -1 }, $inc: { tokenVersion: 1 } });
    return { disabled: true };
  }
}
