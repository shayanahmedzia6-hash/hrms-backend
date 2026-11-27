import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Business, BusinessSchema } from './business.schema.js';
import { Branch, BranchSchema } from './branch.schema.js';
import { IdentityModule } from '../identity/identity.module.js';
import { PlatformController } from './platform.controller.js';
import { BusinessController } from './business.controller.js';
import { PlatformService } from './platform.service.js';

@Module({
  imports: [
    IdentityModule,
    MongooseModule.forFeature([
      { name: Business.name, schema: BusinessSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
  controllers: [PlatformController, BusinessController],
  providers: [PlatformService],
})
export class PlatformModule {}
