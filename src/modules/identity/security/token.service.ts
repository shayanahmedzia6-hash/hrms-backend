import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'node:crypto';

export type AccessClaims = {
  userId: string;
  businessId: string | null;
  accountType: 'platform' | 'business';
  tokenVersion: number;
};

export function newOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class TokenService {
  private readonly key: Uint8Array;

  constructor(config: ConfigService) {
    const secret = config.getOrThrow<string>('JWT_SECRET');
    if (Buffer.byteLength(secret, 'utf8') < 32 || secret.startsWith('REPLACE_')) {
      throw new Error('JWT_SECRET must be a real random secret of at least 32 bytes');
    }
    this.key = new TextEncoder().encode(secret);
  }

  async signAccess(claims: AccessClaims): Promise<string> {
    return new SignJWT({ businessId: claims.businessId, accountType: claims.accountType, tv: claims.tokenVersion })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.userId)
      .setIssuer('hrms-backend')
      .setAudience('hrms-web')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(this.key);
  }

  async verifyAccess(token: string): Promise<AccessClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, { issuer: 'hrms-backend', audience: 'hrms-web', algorithms: ['HS256'] });
      if (!payload.sub || (payload.businessId !== null && typeof payload.businessId !== 'string') ||
        !['business', 'platform'].includes(String(payload.accountType)) ||
        typeof payload.tv !== 'number') throw new Error('Invalid claims');
      return {
        userId: payload.sub,
        businessId: payload.businessId as string | null,
        accountType: payload.accountType as AccessClaims['accountType'],
        tokenVersion: payload.tv,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
