import { describe, expect, it } from 'vitest';
import { HealthController } from './health.controller.js';

describe('health endpoint', () => {
  it('identifies the backend service', () => {
    expect(new HealthController().check()).toEqual({
      status: 'ok',
      service: 'hrms-backend',
    });
  });
});
