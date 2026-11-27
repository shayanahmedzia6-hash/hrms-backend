import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash } from 'node:crypto';
import type { Model } from 'mongoose';
import { LoginAttempt } from './login-attempt.schema.js';

const WINDOW_MS = 15 * 60 * 1000;

function key(value: string) { return createHash('sha256').update(value).digest('hex'); }

@Injectable()
export class LoginLimiterService {
  constructor(@InjectModel(LoginAttempt.name) private attempts: Model<LoginAttempt>) {}

  private keys(identity: string, ip: string) {
    return [
      { key: key(`login:${identity}:${ip}`), limit: 5 },
      { key: key(`ip:${ip}`), limit: 30 },
    ];
  }

  async assertAllowed(identity: string, ip: string) {
    for (const entry of this.keys(identity, ip)) {
      const attempt = await this.attempts.findOne({ key: entry.key, expiresAt: { $gt: new Date() } }).lean();
      if (attempt && attempt.attempts >= entry.limit) {
        throw new HttpException('Too many sign-in attempts. Try again later.', 429);
      }
    }
  }

  async failure(identity: string, ip: string) {
    for (const entry of this.keys(identity, ip)) {
      await this.attempts.updateOne({ key: entry.key, expiresAt: { $lte: new Date() } }, { $set: { attempts: 0, expiresAt: new Date(Date.now() + WINDOW_MS) } });
      await this.attempts.updateOne({ key: entry.key }, { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + WINDOW_MS) } }, { upsert: true });
    }
  }

  async success(identity: string, ip: string) {
    await this.attempts.deleteOne({ key: this.keys(identity, ip)[0].key });
  }
}
