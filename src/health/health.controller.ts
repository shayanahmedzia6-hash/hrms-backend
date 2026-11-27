import { Controller, Get } from '@nestjs/common';
import { Public } from '../modules/identity/guards.js';

@Controller('health')
export class HealthController {
  @Get()
  @Public()
  check() {
    return { status: 'ok', service: 'hrms-backend' };
  }
}
